import { z } from "zod";
const results = z.object({
  results: z.array(
    z.object({
      url: z.url({ protocol: /^https?$/ }),
      title: z.string(),
      content: z.string().nullish(),
    }),
  ),
});
export async function discover(
  query: string,
  signal: AbortSignal,
  base = process.env.CLASSMATE_SEARXNG,
) {
  if (!query || !base)
    throw Error(
      "Use /research query with CLASSMATE_SEARXNG pointing to a local SearXNG JSON instance",
    );
  const endpoint = new URL("/search", base);
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(endpoint.hostname) ||
    !["http:", "https:"].includes(endpoint.protocol)
  )
    throw Error("Use a loopback SearXNG server");
  endpoint.searchParams.set("format", "json");
  endpoint.searchParams.set("q", query);
  const r = await fetch(endpoint, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    redirect: "error",
  }).catch(() => {
    throw Error("Local search unavailable");
  });
  if (!r.ok) throw Error("Search HTTP " + r.status + " · enable JSON output");
  if (!r.body) throw Error("Empty search response");
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of r.body) {
    size += chunk.length;
    if (size > 1000000) throw Error("Search response too large");
    chunks.push(Buffer.from(chunk));
  }
  const hits = results
    .parse(JSON.parse(Buffer.concat(chunks).toString("utf8")))
    .results.slice(0, 6)
    .map((s) => ({ ...s, content: s.content?.slice(0, 1000) ?? "" }));
  if (!hits.length) throw Error("No search results");
  return hits;
}
