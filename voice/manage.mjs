import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const win = process.platform === "win32";
const voice = process.env.CLASSMATE_VOICE_HOME || join(root, ".voice");
const python = join(voice, win ? "Scripts/python.exe" : "bin/python");
const run = (bin, args, optional = false) => {
  const proc = spawnSync(bin, args, {
    cwd: root,
    stdio: "inherit",
    windowsHide: true,
  });
  if (proc.status !== 0 && !optional)
    throw Error(
      "Failed: " + bin + " " + args[0] + ". Check the diagnostics above.",
    );
};
if (process.argv[2] === "setup") {
  if (!process.argv.includes("--download")) {
    console.log(
      "To approve the isolated CUDA wheels and model downloads (several GB), run npm run setup:voice -- --download",
    );
    process.exit(0);
  }
  if (!win && process.platform !== "linux")
    throw Error("Native CUDA speech setup requires Windows or Linux x64.");
  if (!existsSync(python))
    run(win ? "py" : "python3.12", [
      ...(win ? ["-3.12"] : []),
      "-m",
      "venv",
      voice,
    ]);
  const pip = [
    "-m",
    "pip",
    "install",
    "--only-binary=:all:",
    "--disable-pip-version-check",
  ];
  run(python, [
    ...pip,
    "RealtimeTTS[qwen]==0.8.10",
    "stream2sentence==1.2.1",
    "faster-whisper==1.2.1",
    "sounddevice==0.5.3",
    "soxr==1.0.0",
    "psutil==7.2.2",
    "kokoro-onnx==0.6.1",
  ]);
  // Import only the engine adapter. Its optional recorder and Torch stack are unused.
  run(python, [...pip, "--no-deps", "RealtimeSTT==1.2.0"]);
  run(python, ["voice/assets.py", "--download"]);
}
run(
  "nvidia-smi",
  ["--query-gpu=name,driver_version,memory.free,memory.total", "--format=csv"],
  true,
);
if (!existsSync(python)) {
  run(win ? "py" : "python3.12", win ? ["-0p"] : ["--version"], true);
  console.log(
    "Optional companion absent. Text study and system speech remain available.",
  );
} else
  run(python, [
    "voice/doctor.py",
    ...(process.argv.includes("--devices") ? ["--devices"] : []),
  ]);
