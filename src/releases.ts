import { readFileSync, statSync, createReadStream } from "node:fs";
import { basename } from "node:path";
import { createHash } from "node:crypto";
import { z } from "zod";
import { safe } from "./format.js";
const repo = "linux-cmd/classmate-cli";
const base = "https://github.com/" + repo + "/releases/";
export const version = String(
  JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"))
    .version,
);
const releases = z.array(
  z.object({
    tag_name: z.string(),
    prerelease: z.boolean(),
    draft: z.boolean(),
    body: z.string().nullable(),
    assets: z.array(
      z.object({
        name: z.string(),
        browser_download_url: z.string(),
        digest: z.string().nullish(),
      }),
    ),
  }),
);
export function channels(data: unknown, preview: boolean) {
  const sorted = releases
    .parse(data)
    .filter(
      (r) =>
        !r.draft &&
        /^v\d+\.\d+\.\d+(-preview\.\d+)?$/.test(r.tag_name) &&
        r.prerelease === r.tag_name.includes("-preview."),
    )
    .sort((a, b) =>
      b.tag_name.localeCompare(a.tag_name, "en", { numeric: true }),
    );
  return [
    sorted.find((r) => !r.prerelease),
    preview ? sorted.find((r) => r.prerelease) : undefined,
  ]
    .filter((r) => !!r)
    .map((r) => {
      const name = "ClassMate-" + r.tag_name.slice(1) + "-win-x64.exe";
      const asset = r.assets.find(
        (a) =>
          a.name === name &&
          a.browser_download_url ===
            base + "download/" + r.tag_name + "/" + name &&
          /^sha256:[0-9a-f]{64}$/.test(a.digest ?? ""),
      );
      return {
        tag: r.tag_name,
        url: base + "tag/" + r.tag_name,
        notes: safe(r.body ?? "").slice(0, 900),
        asset,
      };
    });
}
export async function checkUpdates(signal: AbortSignal, preview: boolean) {
  const r = await fetch(
    "https://api.github.com/repos/" + repo + "/releases?per_page=30",
    {
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
      headers: {
        "User-Agent": "ClassMate-CLI",
        Accept: "application/vnd.github+json",
      },
    },
  );
  if (!r.ok || !r.body)
    throw Error("GitHub release check unavailable · HTTP " + r.status);
  const parts: Uint8Array[] = [];
  let bytes = 0;
  for await (const c of r.body) {
    bytes += c.length;
    if (bytes > 3000000) throw Error("Oversized release metadata");
    parts.push(c);
  }
  return channels(JSON.parse(Buffer.concat(parts).toString()), preview);
}
export async function verifyFile(
  path: string,
  asset: { name: string; digest?: string | null },
) {
  if (
    basename(path) !== asset.name ||
    /^[/\\]{2}/.test(path) ||
    !statSync(path).isFile() ||
    statSync(path).size > 300000000
  )
    throw Error("Choose the original local installer file");
  const h = createHash("sha256");
  for await (const chunk of createReadStream(path)) h.update(chunk);
  if ("sha256:" + h.digest("hex") !== asset.digest)
    throw Error("Checksum mismatch. Do not run this file.");
  return "SHA-256 matches GitHub. Unsigned installer. Close ClassMate before running it manually.";
}
