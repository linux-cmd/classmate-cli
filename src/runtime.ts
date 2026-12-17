import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
const root = fileURLToPath(new URL("../", import.meta.url));
const voice = process.env.CLASSMATE_VOICE_HOME || join(root, ".voice");
const python = join(
  voice,
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
export const available = () =>
  existsSync(python) && existsSync(join(voice, "models/model.bin"));
export const cpuVoices = ["af_heart", "af_bella", "am_adam", "am_michael"];
const event = z
  .object({
    v: z.literal(1),
    session: z.string(),
    id: z.number().int(),
    event: z.enum([
      "device",
      "configured",
      "loading",
      "playing",
      "played",
      "listening",
      "transcribing",
      "partial",
      "final",
      "level",
      "audio",
      "ready",
      "fragment",
      "metrics",
      "error",
      "cancelled",
      "done",
    ]),
    text: z.string().max(1800).optional(),
    device: z.number().int().nonnegative().optional(),
    label: z.string().max(240).optional(),
    detail: z.string().max(900).optional(),
    rate: z.number().int().optional(),
    channels: z.number().int().optional(),
    level: z.number().min(0).max(100).optional(),
    names: z.array(z.string().max(48)).max(40).optional(),
    ms: z.number().optional(),
    seconds: z.number().optional(),
    ram: z.number().optional(),
    cpu: z.number().optional(),
  })
  .strict();
export type VoiceEvent = z.infer<typeof event>;
const messages: Record<string, string> = {
  gpu: "Qwen needs 3 GB of free GPU memory. Choose Kokoro or free GPU memory.",
  assets: "Missing or invalid voice assets. Run npm run doctor:voice.",
  silence: "No speech detected. Type or try again.",
  device: "Audio device unavailable. Check permissions and device settings.",
  limit: "Speech buffer limit reached. Use a shorter turn.",
  speaker: "Voice unavailable. Select another Qwen speaker.",
  synthesis: "Synthesis stopped. Try a shorter phrase.",
};
export const speakers = [
  "ryan",
  "aiden",
  "serena",
  "vivian",
  "uncle_fu",
  "ono_anna",
  "sohee",
  "eric",
  "dylan",
];
export const settings = z.object({
  direction: z.enum(["input", "output"]).default("output"),
  label: z.string().max(240).default(""),
  speed: z.number().min(0.7).max(1.4).default(1),
  backend: z.enum(["Qwen", "Kokoro"]).default("Qwen"),
  voice: z
    .enum([...speakers, ...cpuVoices] as [string, ...string[]])
    .default("ryan"),
  device: z.number().int().nonnegative().nullable().default(null),
  volume: z.number().int().min(0).max(100).default(80),
  loopback: z.boolean().default(false),
});
export class VoiceRuntime {
  private child?: ChildProcessWithoutNullStreams;
  private session = "";
  private seq = 0;
  private active?: {
    id: number;
    notify: (e: VoiceEvent) => void;
    settle: (error?: Error) => void;
  };
  private idle?: NodeJS.Timeout;
  constructor(
    private memory = false,
    private idleMinutes = 5,
  ) {}
  private start() {
    if (this.child) return;
    if (!available())
      throw Error(
        "Run npm run setup:voice -- --download in the checkout or use system speech.",
      );
    const env: NodeJS.ProcessEnv = {
      CLASSMATE_VOICE_HOME: voice,
      PYTHONUTF8: "1",
      HF_HUB_OFFLINE: "1",
      HF_HUB_DISABLE_TELEMETRY: "1",
      PYTHONNOUSERSITE: "1",
    };
    for (const k of [
      "PATH",
      "SystemRoot",
      "WINDIR",
      "ProgramFiles",
      "ProgramData",
      "SystemDrive",
      "TEMP",
      "TMP",
      "LANG",
      "LD_LIBRARY_PATH",
    ])
      if (process.env[k]) env[k] = process.env[k];
    this.session = randomUUID();
    const child = spawn(
      python,
      [
        "-u",
        join(root, "voice/worker.py"),
        this.session,
        ...(this.memory ? ["--memory"] : []),
      ],
      { env, cwd: voice, windowsHide: true, stdio: "pipe" },
    );
    this.child = child;
    child.stderr.resume();
    const lost = () => {
      if (this.child === child)
        this.close(
          Error("Voice runtime unavailable. Run npm run doctor:voice."),
        );
    };
    child.once("error", lost);
    child.once("exit", lost);
    child.stdin.on("error", lost);
    let buffer = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      if (this.child !== child) return;
      buffer += chunk;
      let index;
      while ((index = buffer.indexOf("\n")) >= 0) {
        if (index > 16384) return lost();
        const line = buffer.slice(0, index);
        buffer = buffer.slice(index + 1);
        try {
          const e = event.parse(JSON.parse(line));
          if (e.session !== this.session || e.id !== this.active?.id) continue;
          const job = this.active;
          job.notify(e);
          if (e.event === "error")
            job.settle(
              Error(
                e.detail ??
                  messages[e.text ?? ""] ??
                  "Local speech failed. Check the runtime and output device.",
              ),
            );
          else if (e.event === "done" || e.event === "cancelled")
            job.settle(e.event === "done" ? undefined : Error("Cancelled"));
        } catch {
          return lost();
        }
      }
      if (buffer.length > 16384) lost();
    });
  }
  private send(id: number, op: string, data: object = {}) {
    const input = this.child?.stdin;
    const line =
      JSON.stringify({ v: 1, session: this.session, id, op, ...data }) + "\n";
    if (
      !input?.writable ||
      input.writableLength > 64000 ||
      Buffer.byteLength(line) > 16384
    ) {
      this.close(Error("Voice buffer unavailable"));
      return;
    }
    input.write(line);
  }
  begin(
    kind: "talk" | "listen" | "warm" | "test" | "devices",
    opts: z.input<typeof settings>,
    notify: (e: VoiceEvent) => void,
  ) {
    const options = settings.parse(opts);
    this.start();
    this.cancel();
    clearTimeout(this.idle);
    const id = ++this.seq;
    let settle!: (error?: Error) => void;
    const done = new Promise<void>((ok, no) => {
      settle = (error) => {
        if (this.active?.id !== id) return;
        clearTimeout(timer);
        this.active = undefined;
        this.idle = setTimeout(
          () => this.close(),
          (this.idleMinutes >= 1 && this.idleMinutes <= 30
            ? this.idleMinutes
            : 5) * 60000,
        );
        this.idle.unref();
        if (error) no(error);
        else ok();
      };
    });
    void done.catch(() => {});
    const timer = setTimeout(
      () => {
        if (this.active?.id === id)
          this.close(Error("Voice session timed out"));
      },
      kind === "listen" ? 65000 : 330000,
    );
    this.active = { id, notify, settle };
    this.send(id, kind, options);
    const control = (op: string, data?: object) => {
      if (this.active?.id === id) this.send(id, op, data);
    };
    return {
      id,
      done,
      write: (text: string) => control("text", { text }),
      end: () => control("end"),
      pause: () => control("pause"),
      resume: () => control("resume"),
      stop: () => {
        if (this.active?.id === id) this.cancel();
      },
    };
  }
  cancel() {
    const a = this.active;
    if (a) {
      this.send(a.id, "stop");
      a.settle(Error("Cancelled"));
    }
  }
  close(error = Error("Voice session closed")) {
    this.active?.settle(error);
    clearTimeout(this.idle);
    const child = this.child;
    this.child = undefined;
    if (child) {
      child.stdin.end();
      const t = setTimeout(() => child.kill(), 2500);
      t.unref();
      child.once("exit", () => clearTimeout(t));
    }
  }
}
