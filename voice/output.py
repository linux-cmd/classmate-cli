"""Shared-mode PortAudio output for a continuous 24 kHz neural PCM turn."""
import numpy as np


class DeviceError(RuntimeError):
    pass


def devices(sd, direction):
    result = []
    for d in sd.query_devices():
        channels = d["max_" + direction + "_channels"]
        if channels:
            host = sd.query_hostapis(d["hostapi"])["name"]
            name = (d["name"] + " · " + host)[:240]
            result.append(dict(device=int(d["index"]), label=name,
                               rate=int(d["default_samplerate"]), channels=int(channels)))
    return sorted(result, key=lambda d: "WASAPI" not in d["label"])


def resolve(sd, options, direction):
    index = options.get("device")
    label = options.get("label")
    if label:
        found = [d["device"] for d in devices(sd, direction) if d["label"] == label]
        if index in found:
            return index
        if len(found) == 1:
            return found[0]
        raise DeviceError("Saved " + direction + " missing or ambiguous. Select another device · " + label)
    if index is None and direction == "output":
        index = sd.default.device[1]
        if index < 0:
            raise DeviceError("No default output. Select an output in Live Tutor.")
    return index


def negotiate(sd, d):
    preferred = int(d["default_samplerate"])
    rates = dict.fromkeys([preferred, 48000, 44100, 24000, 96000, 32000, 16000, 22050])
    errors = []
    for rate in rates:
        for channels in (2, 1):
            if channels > d["max_output_channels"] or rate <= 0:
                continue
            config = dict(device=d["index"], samplerate=rate, channels=channels, dtype="int16")
            try:
                sd.check_output_settings(**config)
                return config
            except (ValueError, sd.PortAudioError) as exc:
                errors.append(f"{rate} Hz/{channels}ch {exc}")
    raise DeviceError(f"#{d['index']} {d['name']} · No compatible output. " + "; ".join(errors)[:600])


class Converter:
    def __init__(self, rate, channels, volume):
        self.gain = np.float32(volume / 100.0)
        self.channels = channels
        self.src = None
        if rate != 24000:
            try:
                import soxr
            except ImportError as exc:
                raise DeviceError("Missing soxr. Run npm run setup:voice -- --download") from exc
            self.src = soxr.ResampleStream(24000, rate, 1, dtype="float32", quality="MQ")

    def convert(self, samples, last=False):
        data = samples.astype("float32") * self.gain
        if self.src is not None:
            data = self.src.resample_chunk(data, last=last)
        pcm = np.clip(np.rint(data), -32768, 32767).astype("<i2")
        return pcm if self.channels == 1 else np.repeat(pcm, 2)


class Output:
    def __init__(self, sd, options, cancel, notify):
        self.cancel = cancel
        self.notify = notify
        self.pending = False
        self.started = False
        self.frames = self.underflows = 0
        self.description = "Output"
        try:
            index = resolve(sd, options, "output")
            self.description = f"Output #{index}"
            d = sd.query_devices(index, "output")
            host = sd.query_hostapis(d["hostapi"])["name"]
            config = negotiate(sd, d)
            rate, channels = config["samplerate"], config["channels"]
            self.description = f"#{index} {d['name']} · {host} · {rate} Hz/{channels}ch"
            self.converter = Converter(rate, channels, options["volume"])
            self.chunk = max(1, rate // 50) * channels
            self.stream = sd.RawOutputStream(**config, latency="low")
            notify("configured", self.description)
        except DeviceError:
            raise
        except Exception as exc:
            raise DeviceError(f"{self.description} · open failed · {exc}") from exc

    def write(self, samples, last=False):
        if self.cancel.is_set():
            return
        try:
            self.pending = not last
            data = self.converter.convert(samples, last)
            for i in range(0, data.size, self.chunk):
                if self.cancel.is_set():
                    return
                block = data[i:i+self.chunk]
                if not self.started:
                    self.stream.start()
                if self.stream.write(block.tobytes()):
                    self.underflows += 1
                self.frames += block.size // self.converter.channels
                if not self.started:
                    self.started = True
                    self.notify("playing", self.description)
        except Exception as exc:
            raise DeviceError(f"{self.description} · write failed · {exc}") from exc

    def close(self, success):
        try:
            if success and self.pending and not self.cancel.is_set():
                self.write(np.empty(0, dtype="<i2"), True)
            if self.started:
                if self.cancel.is_set() or not success:
                    self.stream.abort()
                else:
                    self.stream.stop()
                    self.notify("played", f"{self.description} · {self.frames} frames · {self.underflows} underruns")
        except Exception as exc:
            raise DeviceError(f"{self.description} · drain failed · {exc}") from exc
        finally:
            self.stream.close()


def chime():
    # Two soft notes with short ramps, through the exact same conversion path.
    t = np.arange(7200) / 24000
    envelope = np.minimum(1, np.minimum(t, .3-t) * 50)
    return np.concatenate([np.sin(2*np.pi*f*t)*envelope*4000 for f in (523.25, 659.25)]).astype("<i2")
