"""Local speech sidecar. Only newline JSON on the private inherited pipes."""
import os
import sys
import json
import queue
import threading
import time

# Native libraries can write diagnostics to fd 1. Keep protocol framing separate.
wire = os.fdopen(os.dup(1), "w", encoding="utf-8")
os.dup2(2, 1)
from playback import Playback
from output import Output, DeviceError, devices, resolve, chime
from assets import root, talker, codec, qwen, kokoro, whisper, valid
import numpy as np
import psutil

session = sys.argv[1]
memory = "--memory" in sys.argv
lock = threading.Lock()
cpu = tts = stt = current = None
jobs = queue.Queue(2)
start = time.monotonic


def send(turn, event, **data):
    with lock:
        print(json.dumps(dict(v=1, session=session, id=turn, event=event, **data)), file=wire, flush=True)


def models():
    global tts
    if tts is None:
        import subprocess
        try:
            free = subprocess.check_output(["nvidia-smi", "--query-gpu=memory.free", "--format=csv,noheader,nounits"], timeout=6, text=True)
        except (OSError, subprocess.SubprocessError):
            raise RuntimeError("gpu")
        if int(free.splitlines()[0]) < 3000:
            raise RuntimeError("gpu")
        if not all(valid(root / name, digest) for name, digest in qwen[2].items()):
            raise RuntimeError("assets")
        from RealtimeTTS import QwenEngine
        tts = QwenEngine(model_id="Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice",
                         talker_path=root / talker, codec_path=root / codec,
                         local_files_only=True, max_new_tokens=512)
    return tts


def recognizer():
    global stt
    if stt is None:
        if not all(valid(root / name, digest) for name, digest in whisper[2].items()):
            raise RuntimeError("assets")
        from RealtimeSTT.transcription_engines.base import TranscriptionEngineConfig
        from RealtimeSTT.transcription_engines.faster_whisper_engine import FasterWhisperEngine
        stt = FasterWhisperEngine(TranscriptionEngineConfig(
            model=str(root), device="cpu", compute_type="int8", beam_size=1,
            suppress_tokens=[-1], vad_filter=False))
    return stt


def speech_regions(audio):
    from faster_whisper.vad import get_speech_timestamps, VadOptions
    return get_speech_timestamps(audio, VadOptions(min_silence_duration_ms=450,
                                                   min_speech_duration_ms=180, speech_pad_ms=40))


class Turn:
    def __init__(self, msg):
        self.id = msg["id"]
        self.kind = msg["op"]
        self.options = msg
        self.cancel = threading.Event()
        self.finish = threading.Event()
        self.resume = threading.Event()
        self.resume.set()
        self.parts = queue.Queue(48)
        self.size = 0
        self.samples = 0
        self.stream = None
        self.audio = []
        self.sent = False
        self.ended = False

    def stop(self):
        self.cancel.set()
        self.resume.set()
        if tts and self.kind in ("talk","warm"):
            tts.stop()

    def text(self):
        while not self.cancel.is_set():
            try:
                part = self.parts.get(timeout=.05)
            except queue.Empty:
                if self.finish.is_set() and self.parts.empty():
                    return
                continue
            yield part

    def put(self, pcm):
        # Native synthesis blocks once the playback buffer fills.
        for offset in range(0, len(pcm), 960):
            self.resume.wait()
            if self.cancel.is_set():
                return
            a = np.frombuffer(pcm[offset:offset+960], dtype="<i2")
            if not self.samples:
                send(self.id, "audio", ms=round(1000*(start()-self.begin)))
            self.samples += len(a)
            if self.samples > 24000 * 240:
                raise RuntimeError("limit")
            self.playback.put((a,self.samples))

    def output(self, item):
        a, count = item
        if memory:
            if self.options.get("loopback"):
                self.audio.append(a)
        else:
            self.stream.write(a)
        if count % 4800 < len(a):
            self.level(a.astype("float32") / 32768)

    def level(self, a):
        if a.size:
            send(self.id, "level", level=min(100, int(300*np.sqrt(np.mean(a*a)))))

    def prepare(self):
        if not memory:
            import sounddevice as sd
            self.stream = Output(sd, self.options, self.cancel,
                                 lambda event, text: send(self.id, event, text=text))
        self.playback = Playback(self.output, self.cancel, self.resume)

    def drain(self):
        success = False
        try:
            self.playback.drain()
            success = True
        finally:
            if self.stream:
                self.stream.close(success)
            self.playback = None

    def test_speaker(self):
        self.prepare()
        try:
            self.begin = start()
            self.put(chime().tobytes())
        finally:
            self.drain()

    def talk(self):
        send(self.id, "loading")
        from stream2sentence import generate_sentences
        global cpu
        if self.options.get("backend") == "Kokoro":
            if cpu is None:
                if not all(valid(root/name,digest) for name,digest in kokoro[2].items()):
                    raise RuntimeError("assets")
                from kokoro_onnx import Kokoro
                cpu = Kokoro(str(root/"kokoro-v1.0.int8.onnx"),str(root/"voices-v1.0.bin"))
            engine = cpu
            if self.options["voice"] not in engine.get_voices():
                raise RuntimeError("speaker")
            send(self.id,"ready",names=engine.get_voices()[:35])
        else:
            engine = models()
            if self.cancel.is_set():
                return
            voices = engine.get_voices()
            voice = next((v for v in voices if v.name.lower() == self.options["voice"].lower()), None)
            if not voice:
                raise RuntimeError("speaker")
            if not engine.current_voice or engine.current_voice.name != voice.name:
                engine.set_voice(voice)
            send(self.id, "ready", names=[v.name for v in voices])
        if self.cancel.is_set():
            return
        if self.kind=="warm":
            if engine is cpu:
                cpu.create("Ready.",voice=self.options["voice"])
            return
        self.prepare()
        engine.queue = self
        try:
            for phrase in generate_sentences(self.text(), tokenizer="rule-based", context_size=3,
                    context_size_look_overhead=3, quick_yield_single_sentence_fragment=True,
                    quick_yield_for_all_sentences=True, minimum_first_fragment_length=18,
                    force_first_fragment_after_words=20):
                self.resume.wait()
                if self.cancel.is_set():
                    return
                if not self.sent:
                    self.begin = start()
                    self.sent = True
                    send(self.id, "fragment")
                if len(phrase)>800:
                    raise RuntimeError("limit")
                if engine is cpu:
                    samples,hz=engine.create(phrase, voice=self.options["voice"],speed=self.options["speed"])
                    if hz!=24000:
                        raise RuntimeError("synthesis")
                    self.put((np.clip(samples,-1,1)*32767).astype("<i2").tobytes())
                elif not engine.synthesize(phrase):
                    if not self.cancel.is_set():
                        raise RuntimeError("synthesis")
                    return
            if self.samples:
                elapsed = start()-self.begin
                send(self.id, "metrics", ms=round(elapsed*1000), seconds=self.samples/24000,
                     cpu=round((time.process_time()-self.cpu)/max(.001,start()-self.started)*100,1),
                     ram=psutil.Process().memory_info().rss//1048576)
        finally:
            engine.queue = queue.Queue()
            self.drain()
        if self.audio and not self.cancel.is_set():
            data = np.concatenate(self.audio).astype("float32") / 32768
            data = np.interp(np.arange(0, len(data), 1.5), np.arange(len(data)), data).astype("float32")
            if not speech_regions(data):
                raise RuntimeError("silence")
            send(self.id, "final", text=recognizer().transcribe(data,language="en").text[:1800])

    def listen(self):
        if memory:
            raise RuntimeError("device")
        import sounddevice as sd
        engine = recognizer()
        if self.cancel.is_set() or self.finish.is_set():
            return
        frames = queue.Queue(120)
        overflow = threading.Event()

        def callback(buf, count, timing, status):
            try:
                if status.input_overflow:
                    overflow.set()
                frames.put_nowait(buf[:,0].copy())
            except queue.Full:
                overflow.set()

        chunks = []
        voiced = False
        with sd.InputStream(device=resolve(sd, self.options, "input"), channels=1, samplerate=16000,
                            blocksize=1600, dtype="float32", callback=callback):
            send(self.id, "listening")
            until = start()+40
            while not (self.cancel.is_set() or self.finish.is_set()) and start()<until and len(chunks)<400:
                if overflow.is_set():
                    raise RuntimeError("device")
                try:
                    block = frames.get(timeout=.15)
                except queue.Empty:
                    continue
                chunks.append(block)
                self.level(block)
                if len(chunks)%4:
                    continue
                audio = np.concatenate(chunks)
                regions = speech_regions(audio)
                if regions:
                    voiced = True
                    if len(audio)-regions[-1]["end"] > 12000:
                        break
                    if len(chunks)%12==0 and not self.cancel.is_set():
                        send(self.id, "partial", text=engine.transcribe(audio[-128000:],language="en").text[:1800])
                elif len(chunks)>100:
                    break
        if self.cancel.is_set():
            return
        send(self.id, "transcribing")
        if not chunks or not (voiced or speech_regions(np.concatenate(chunks))):
            raise RuntimeError("silence")
        text = engine.transcribe(np.concatenate(chunks),language="en").text.strip()
        if not text:
            raise RuntimeError("silence")
        send(self.id, "final", text=text[:1800])


def worker():
    while True:
        turn = jobs.get()
        if turn is None:
            break
        try:
            turn.started,turn.cpu = start(),time.process_time()
            if not turn.cancel.is_set():
                if turn.kind == "devices":
                    if not memory:
                        import sounddevice as sd
                        for item in devices(sd, turn.options["direction"])[:256]:
                            if turn.cancel.is_set():
                                break
                            send(turn.id, "device", **item)
                elif turn.kind == "test":
                    turn.test_speaker()
                elif turn.kind in ("talk","warm"):
                    turn.talk()
                else:
                    turn.listen()
        except Exception as exc:
            if not turn.cancel.is_set():
                reason = str(exc)
                if isinstance(exc, DeviceError) or isinstance(exc.__cause__, DeviceError):
                    send(turn.id, "error", text="device", detail=reason[:900])
                    continue
                if reason not in ("assets","speaker","gpu","silence","limit","synthesis","device"):
                    reason = "device" if turn.kind=="listen" else "runtime"
                send(turn.id,"error",text=reason)
        finally:
            turn.ended = True
            turn.audio.clear()
            send(turn.id,"cancelled" if turn.cancel.is_set() else "done")


def dispatch(msg):
    global current
    if msg.get("v") != 1 or msg.get("session") != session:
        return
    i = msg["id"]
    op = msg["op"]
    if type(i) is not int or i<1:
        return
    if op in ("talk","listen","warm","devices","test"):
        if op=="devices" and msg.get("direction") not in ("output","input"):
            raise ValueError()
        if not isinstance(msg.get("label",""),str) or len(msg.get("label",""))>240:
            raise ValueError()
        if current and i <= current.id:
            return
        if current and not current.ended:
            current.stop()
        if msg.get("device") is not None and (type(msg["device"]) is not int or msg["device"]<0):
            raise ValueError()
        if op in ("talk","warm","test") and (not 0.7<=msg["speed"]<=1.4 or not isinstance(msg["voice"],str) or len(msg["voice"])>40 or not 0<=msg["volume"]<=100):
            raise ValueError()
        current = Turn(msg)
        jobs.put_nowait(current)
    elif current and i==current.id and not current.ended:
        if op=="stop":
            current.stop()
        elif op=="end":
            current.finish.set()
        elif op=="pause":
            current.resume.clear()
        elif op=="resume":
            current.resume.set()
        elif op=="text" and current.kind=="talk" and not current.finish.is_set():
            value = msg["text"]
            if not isinstance(value,str) or len(value)>1800:
                raise ValueError()
            current.size += len(value)
            if current.size>12000:
                raise ValueError()
            current.parts.put_nowait(value)


if __name__ == "__main__":
    thread = threading.Thread(target=worker,daemon=True)
    thread.start()
    try:
        while raw := sys.stdin.buffer.readline(16385):
            if len(raw)>16384:
                break
            try:
                dispatch(json.loads(raw))
            except (TypeError,ValueError,KeyError,AttributeError,queue.Full):
                if current:
                    current.stop()
                    send(current.id,"error",text="limit")
    finally:
        if current:
            current.stop()
        jobs.put(None,timeout=2)
        thread.join(timeout=2)
        if tts and not thread.is_alive():
            tts.shutdown()
        os._exit(0)
