import { speakable } from "./speech.js";
import { fileURLToPath } from "node:url";
import { existsSync, statSync, readFileSync } from "node:fs";
import { resolve, basename, extname } from "node:path";
import { execFile } from "node:child_process";
import type { Store } from "./store.js";
function tool(bin: string, args: string[], signal: AbortSignal, input = "") {
  return new Promise<string>((ok, no) => {
    const p = execFile(
      bin,
      args,
      {
        signal,
        windowsHide: true,
        timeout: 120000,
        maxBuffer: 8000000,
        env: {
          ...Object.fromEntries(
            Object.entries(process.env).filter(([key]) =>
              /^(path|systemroot|windir|temp|tmp|lang|home|userprofile|localappdata|appdata|programfiles|pathext|comspec|tessdata_prefix)$/i.test(
                key,
              ),
            ),
          ),
          PYTHONUTF8: "1",
          PYTHONNOUSERSITE: "1",
        },
      },
      (err, out) =>
        err
          ? no(
              Error(
                bin +
                  " unavailable or failed. Check installation, input and device permissions.",
              ),
            )
          : ok(out.trim()),
    );
    p.stdin?.on("error", () => {});
    p.stdin?.end(input);
  });
}
export async function ingest(db: Store, path: string, signal: AbortSignal) {
  const file = resolve(path.replace(/^"|"$/g, "")),
    ext = extname(file).toLowerCase(),
    info = statSync(file);
  if (!info.isFile() || info.size > 25000000)
    throw Error("Choose a local file under 25 MB");
  let body = "";
  if (ext === ".html") {
    const { extract } = await import("./sources.js");
    body = extract(readFileSync(file, "utf8")).text;
  } else if ([".txt", ".md", ".csv", ".srt", ".vtt", ".tsv"].includes(ext))
    body = readFileSync(file, "utf8");
  else if ([".pdf", ".docx", ".pptx", ".xlsx"].includes(ext)) {
    const converter = fileURLToPath(
      new URL(
        process.platform === "win32"
          ? "../.converters/Scripts/markitdown.exe"
          : "../.converters/bin/markitdown",
        import.meta.url,
      ),
    );
    body = await tool(
      existsSync(converter) ? converter : "markitdown",
      [file],
      signal,
    );
  } else if ([".jpg", ".jpeg", ".png"].includes(ext))
    body = await tool("tesseract", [file, "stdout"], signal);
  else
    throw Error(
      "Unsupported format. Try TXT, MD, CSV, SRT, VTT, PDF, DOCX, PPTX, XLSX, HTML, JPG or PNG.",
    );
  if (!body.trim() || body.includes("\0"))
    throw Error("No readable text extracted");
  return (
    "Imported #" +
    db.add("document", basename(file), body, {
      bytes: info.size,
      modified: info.mtimeMs,
    }) +
    " · /study ID question"
  );
}
export function voices(signal: AbortSignal) {
  if (process.platform !== "win32")
    throw Error("Voice selection requires Windows Speech");
  return tool(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name }",
    ],
    signal,
  );
}
export function speech(
  text: string,
  signal: AbortSignal,
  rate = 0,
  voice = "",
) {
  text = speakable(text);
  if (process.platform === "win32")
    return tool(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "Add-Type -AssemblyName System.Speech; $voice=New-Object System.Speech.Synthesis.SpeechSynthesizer; [Console]::InputEncoding=[Text.UTF8Encoding]::new($false); $argsData=ConvertFrom-Json -InputObject ([Console]::In.ReadToEnd()); if ($argsData.voice) {$voice.SelectVoice($argsData.voice)}; $voice.Rate=[int]$argsData.rate; $voice.Speak($argsData.text)",
      ],
      signal,
      JSON.stringify({ text, voice, rate }),
    );
  return tool(
    process.platform === "darwin" ? "say" : "espeak-ng",
    [],
    signal,
    text,
  );
}
export function listen(signal: AbortSignal) {
  if (process.platform !== "win32")
    throw Error("Voice capture currently requires Windows Speech");
  return tool(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Add-Type -AssemblyName System.Speech; $r=New-Object System.Speech.Recognition.SpeechRecognitionEngine; $r.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar)); $r.SetInputToDefaultAudioDevice(); $r.Recognize([TimeSpan]::FromSeconds(10)).Text",
    ],
    signal,
  );
}
