import { z } from "zod";
export const repo = "https://github.com/linux-cmd/classmate-cli";
const api =
  "https://api.github.com/repos/linux-cmd/classmate-cli/releases?per_page=100";
const asset = z.object({
  name: z.string(),
  size: z.number().int().positive(),
  digest: z.string().nullable().optional(),
  browser_download_url: z.string().url(),
  state: z.literal("uploaded"),
});
const schema = z.object({
  tag_name: z.string().regex(/^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/),
  published_at: z.iso.datetime(),
  prerelease: z.boolean(),
  draft: z.literal(false),
  body: z.string().nullish(),
  name: z.string().nullish(),
  assets: z.array(z.unknown()),
});
export function parse(raw) {
  const entries = z
    .array(z.unknown())
    .parse(raw)
    .flatMap((row) => {
      const r = schema.safeParse(row);
      if (!r.success) return [];
      const {
        tag_name: tag,
        published_at: date,
        prerelease,
        body,
        name,
        assets,
      } = r.data;
      const files = assets.flatMap((a) => {
        const ok = asset.safeParse(a);
        if (!ok.success) return [];
        const { name, size, digest, browser_download_url: url } = ok.data;
        const platform = name.slice(("ClassMate-" + tag.slice(1) + "-").length);
        if (
          !name.startsWith("ClassMate-" + tag.slice(1) + "-") ||
          !/^(win-(x64|arm64)\.exe|macos-(x64|arm64)\.dmg|linux-(x64|arm64)\.AppImage)$/.test(
            platform,
          ) ||
          url !== repo + "/releases/download/" + tag + "/" + name
        )
          return [];
        return [
          {
            name,
            size,
            url,
            platform: platform.split(".")[0],
            sha: digest?.match(/^sha256:([a-f0-9]{64})$/)?.[1] ?? "",
          },
        ];
      });
      return [
        {
          tag,
          date,
          preview: prerelease || tag.includes("-"),
          notes: body?.slice(0, 20000) ?? "",
          title: name || tag,
          files,
        },
      ];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!entries.length) throw Error("No published versions");
  return entries;
}
async function read(url, etag) {
  const r = await fetch(url, {
    headers: {
      "User-Agent": "ClassMate-Release-Reader",
      ...(etag ? { "If-None-Match": etag } : {}),
    },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (r.status === 304 && etag) return null;
  if (!r.ok || !r.body) throw Error("Source unavailable " + r.status);
  let text = "",
    n = 0;
  const decoder = new TextDecoder();
  for await (const chunk of r.body) {
    if ((n += chunk.length) > 3000000) throw Error("Response too large");
    text += decoder.decode(chunk, { stream: true });
  }
  return { body: text + decoder.decode(), etag: r.headers.get("etag") || "" };
}
export async function refresh(previous) {
  const data = await read(api, previous?.etag);
  if (!data) return previous;
  const releases = parse(JSON.parse(data.body));
  const tag = releases[0].tag;
  const [manual, changes] = await Promise.all(
    ["README.md", "CHANGELOG.md"].map(
      async (path) =>
        (
          await read(
            "https://raw.githubusercontent.com/linux-cmd/classmate-cli/" +
              tag +
              "/" +
              path,
          )
        )?.body || "",
    ),
  );
  if (!manual || !changes) throw Error("Missing tagged documentation");
  return { etag: data.etag, releases, manual, changes };
}
export async function safe(previous, reader = refresh) {
  try {
    return await reader(previous);
  } catch {
    return previous;
  }
}
