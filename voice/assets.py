"""Pinned, non-executable assets. Run only after download consent."""
import hashlib
import os
import shutil
from concurrent.futures import ThreadPoolExecutor
import sys
import urllib.request
from pathlib import Path

root = Path(os.environ.get("CLASSMATE_VOICE_HOME", Path(__file__).resolve().parents[1] / ".voice")) / "models"
talker = "qwen-talker-0.6b-customvoice-Q8_0.gguf"
codec = "qwen-tokenizer-12hz-Q8_0.gguf"
qwen = ("Serveurperso/Qwen3-TTS-GGUF", "b7ee2e8c7459c3bea99da23e3d178125a7d1713c", {
    talker: "4eb38675c736ed6ac72012846ac8d6ef80e5af8bc05726870f0b3a6569588519",
    codec: "1883beeed99348fc35e23dd225e9082f93f6f8c109330a33d935baa8acdbfd94",
})
whisper = ("Systran/faster-whisper-base.en", "3d3d5dee26484f91867d81cb899cfcf72b96be6c", {
    "config.json": "f3bc3821e9fc76a27bae538e11ae5b677dcdd352b4600429ce7951d398569aeb",
    "model.bin": "2a166925539a16005f14ff328359f9b9adb9dc4fb631bb3b227526862e93e2ef",
    "tokenizer.json": "929c5252409436dce1b38a75d1abbcb5e132d170d8e324e4e04ed915fa2d22df",
    "vocabulary.txt": "ff77588746d3a2595d32ab5b69ffd7b95ce2441ac57533cb66fc3eb575a115cf",
})

kokoro = ("thewh1teagle/kokoro-onnx", "model-files-v1.0", {
    "kokoro-v1.0.int8.onnx": "6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
})

def valid(path, digest):
    if not path.is_file():
        return False
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest() == digest

def download(url, path):
    def read(start):
        for attempt in range(3):
            try:
                req = urllib.request.Request(url, headers={"Range": f"bytes={start}-{start+chunk-1}"})
                with urllib.request.urlopen(req, timeout=60) as response:
                    if response.status != 206:
                        if start or int(response.headers.get("Content-Length",0)) > chunk:
                            raise ValueError("Server lacks range support")
                        return response.read(chunk), 0
                    total = int(response.headers["Content-Range"].split("/")[-1])
                    data = response.read(chunk+1)
                    if total > 1100000000 or len(data) != min(chunk,total-start):
                        raise ValueError("Unexpected download size")
                    return data,total
            except Exception:
                if attempt==2:
                    raise
    chunk=8*1024*1024
    first,size=read(0)
    with path.open("wb") as out, ThreadPoolExecutor(4) as pool:
        out.write(first)
        for start in range(chunk,size,4*chunk):
            for block,_ in pool.map(read,range(start,min(size,start+4*chunk),chunk)):
                out.write(block)

def install(repo, revision, files):
    cache = Path.home() / ".cache/huggingface/hub" / ("models--" + repo.replace("/", "--"))
    root.mkdir(parents=True, exist_ok=True)
    for name, digest in files.items():
        target = root / name
        if valid(target, digest):
            continue
        temp = target.with_suffix(".partial")
        try:
            existing = next((p for p in cache.glob("snapshots/*/" + name) if valid(p, digest)), None)
            if existing:
                shutil.copyfile(existing, temp)
            else:
                print("Fetching", name, flush=True)
                url = f"https://huggingface.co/{repo}/resolve/{revision}/{name}"
                if repo==kokoro[0]:
                    url=f"https://github.com/{repo}/releases/download/{revision}/{name}"
                    with urllib.request.urlopen(url,timeout=120) as source,temp.open("wb") as out:
                        while buf:=source.read(1048576):
                            if out.tell()>100000000:
                                raise ValueError("Model file too large")
                            out.write(buf)
                else:
                    download(url,temp)
            if not valid(temp, digest):
                raise ValueError("Checksum mismatch for " + name)
            os.replace(temp, target)
            print("Verified", name, flush=True)
        finally:
            temp.unlink(missing_ok=True)

if __name__ == "__main__" and sys.argv[1:] == ["--download"]:
    install(*qwen)
    install(*whisper)
    install(*kokoro)