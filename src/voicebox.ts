import { z } from "zod";
import { speakable } from "./speech.js";
const id = z.string().regex(/^[\w-]{1,80}$/);
const profiles = z
  .array(
    z.object({
      id,
      name: z.string().min(1).max(180),
      language: z.string().max(30),
    }),
  )
  .max(500);
const health = z.object({
  status: z.string(),
  model_downloaded: z.boolean().optional(),
  model_loaded: z.boolean(),
  model_size: z.string().nullable().optional(),
});
export class Voicebox {
  readonly base: string;
  constructor(url = process.env.CLASSMATE_VOICEBOX ?? "") {
    if (!/^http:\/\/127\.0\.0\.1:\d{1,5}\/?$/.test(url))
      throw Error(
        "Set CLASSMATE_VOICEBOX to an explicit http://127.0.0.1:PORT",
      );
    this.base = new URL(url).origin;
  }
  async request(path: string, signal: AbortSignal, body?: object) {
    const res = await fetch(this.base + path, {
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.any([
        signal,
        AbortSignal.timeout(body ? 120000 : 4000),
      ]),
      ...(body
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        : {}),
    });
    if (!res.ok || !res.body)
      throw Error(
        "Voicebox unavailable or access denied. Keep existing authentication enabled.",
      );
    const reader = res.body.getReader(),
      chunks: Buffer[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 262144) {
        await reader.cancel();
        throw Error("Oversized Voicebox response");
      }
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  }
  async discover(signal: AbortSignal) {
    const status = health.parse(await this.request("/health", signal));
    const voices = profiles.parse(await this.request("/profiles", signal));
    return { status, voices, delivery: "Complete utterance" };
  }
  async lecture(index: number, text: string, signal: AbortSignal) {
    const { status, voices } = await this.discover(signal);
    if (!status.model_loaded && !status.model_downloaded)
      throw Error("Load the desired model in Voicebox first.");
    const voice = voices[index - 1];
    if (!voice) throw Error("Choose a voice number from /voicebox");
    const content = speakable(text).slice(0, 1600);
    if (!content) throw Error("Nothing to narrate");
    const result = z
      .object({ id, profile_id: id })
      .parse(
        await this.request("/generate", signal, {
          profile_id: voice.id,
          language: voice.language,
          text: content,
        }),
      );
    if (result.profile_id !== voice.id)
      throw Error("Unexpected Voicebox profile");
    return "Generated in Voicebox history · open Voicebox to play " + result.id;
  }
}
