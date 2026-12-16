import { execFile } from "node:child_process";
const flags = ["-NoProfile", "-NonInteractive", "-Command"];
const recognition = `
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Speech
$r=New-Object System.Speech.Recognition.SpeechRecognitionEngine
try{
$r.LoadGrammar((New-Object System.Speech.Recognition.DictationGrammar))
$r.SetInputToDefaultAudioDevice()
Register-ObjectEvent -InputObject $r -EventName SpeechRecognized -SourceIdentifier Words | Out-Null
Register-ObjectEvent -InputObject $r -EventName RecognizeCompleted -SourceIdentifier Done | Out-Null
$r.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Multiple)
[void][Console]::ReadLine()
$r.RecognizeAsyncStop()
Wait-Event -SourceIdentifier Done -Timeout 3 | Out-Null
Get-Event -SourceIdentifier Words -ErrorAction SilentlyContinue | ForEach-Object {$_.SourceEventArgs.Result.Text}
}finally{$r.Dispose()}
`;
export function capture(signal: AbortSignal, onStop: (fn: () => void) => void) {
  if (process.platform !== "win32")
    throw Error("Use text input. Voice capture requires Windows Speech.");
  return new Promise<string>((ok, no) => {
    const child = execFile(
      "powershell.exe",
      [...flags, recognition],
      { signal, windowsHide: true, timeout: 50000, maxBuffer: 32000 },
      (err, out) => {
        clearTimeout(timer);
        if (err)
          no(
            Error(
              "Speech unavailable. Check the Windows default device, language and microphone access.",
            ),
          );
        else ok(out.trim().replace(/[\r\n]+/g, " "));
      },
    );
    const stop = () => {
      if (child.stdin?.writable) child.stdin.end("stop\n");
    };
    child.stdin?.on("error", () => {});
    const timer = setTimeout(stop, 40000);
    onStop(stop);
  });
}
