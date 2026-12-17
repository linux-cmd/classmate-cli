import sys
import importlib.metadata as metadata
from assets import qwen, kokoro, whisper, valid, root

print("Python", sys.version.split()[0])
for name in ("kokoro-onnx","RealtimeTTS","realtimetts-qwen-native","RealtimeSTT","stream2sentence","faster-whisper","sounddevice","soxr","psutil"):
    try:
        print(name,metadata.version(name))
    except metadata.PackageNotFoundError:
        print(name,"missing")
for name,digest in {**qwen[2],**kokoro[2],**whisper[2]}.items():
    print(name,"verified" if valid(root / name,digest) else "absent or invalid")
if "--devices" in sys.argv:
    import sounddevice
    from output import devices, negotiate
    for direction in ("output", "input"):
        for d in devices(sounddevice, direction):
            print(direction, d)
            if direction == "output" and "WASAPI" in d["label"]:
                try:
                    print("  supported", negotiate(sounddevice, sounddevice.query_devices(d["device"], "output")))
                except RuntimeError as exc:
                    print(exc)
