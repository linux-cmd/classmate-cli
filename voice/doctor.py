import sys
import importlib.metadata as metadata
from assets import qwen, kokoro, whisper, valid, root

print("Python", sys.version.split()[0])
for name in ("kokoro-onnx","RealtimeTTS","realtimetts-qwen-native","RealtimeSTT","stream2sentence","faster-whisper","sounddevice","psutil"):
    try:
        print(name,metadata.version(name))
    except metadata.PackageNotFoundError:
        print(name,"missing")
for name,digest in {**qwen[2],**kokoro[2],**whisper[2]}.items():
    print(name,"verified" if valid(root / name,digest) else "absent or invalid")
if "--devices" in sys.argv:
    import sounddevice
    print(sounddevice.query_devices())
