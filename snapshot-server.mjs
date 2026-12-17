// Single workspace, local loopback only. Use an authenticated SSH tunnel for remote access.
import { createServer } from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  linkSync,
  unlinkSync,
} from "node:fs";
export function service(directory, secret) {
  if (!/^[-_a-zA-Z0-9]{32,128}$/.test(secret ?? ""))
    throw Error(
      "Set a random CLASSMATE_SYNC_SECRET (32–128 URL-safe characters)",
    );
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const head = () =>
    readdirSync(directory).reduce(
      (n, s) => (/^\d+\.cm$/.test(s) ? Math.max(n, parseInt(s, 10)) : n),
      0,
    );
  const file = (n) => join(directory, n + ".cm");
  const key = Buffer.from("Bearer " + secret);
  return createServer({ requestTimeout: 30000 }, async (req, res) => {
    const answer = (status, text = "") => {
      res.writeHead(status, {
        "Cache-Control": "no-store",
        "Content-Type": "application/octet-stream",
      });
      res.end(text);
    };
    try {
      const auth = Buffer.from(req.headers.authorization ?? "");
      if (
        req.headers.origin ||
        auth.length !== key.length ||
        !timingSafeEqual(auth, key)
      )
        return answer(401);
      if (req.method === "GET" && req.url === "/v1/head")
        return answer(200, String(head()));
      if (req.method === "GET" && /^\/v1\/[1-9]\d{0,5}$/.test(req.url))
        return answer(200, readFileSync(file(Number(req.url.slice(4)))));
      if (req.method !== "PUT" || req.url !== "/v1/head") return answer(404);
      const base = head();
      if (req.headers["if-match"] !== '"' + base + '"' || base >= 999999)
        return answer(412);
      const length = Number(req.headers["content-length"]);
      if (!Number.isInteger(length) || length < 70 || length > 32000000)
        return answer(413);
      const parts = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > length) return answer(413);
        parts.push(chunk);
      }
      const body = Buffer.concat(parts);
      if (bytes !== length || body.subarray(0, 4).toString() !== "CM2.")
        return answer(400);
      const tmp = join(directory, randomUUID() + ".part");
      writeFileSync(tmp, body, { mode: 0o600, flag: "wx", flush: true });
      try {
        linkSync(tmp, file(base + 1));
      } finally {
        unlinkSync(tmp);
      }
      answer(201, String(base + 1));
    } catch (err) {
      answer(err.code === "EEXIST" ? 412 : err.code === "ENOENT" ? 404 : 500);
    }
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  service(
    process.env.CLASSMATE_SYNC_DIR || "snapshots",
    process.env.CLASSMATE_SYNC_SECRET,
  ).listen(Number(process.env.CLASSMATE_SYNC_PORT || 8791), "127.0.0.1", () =>
    console.log("Snapshot server listening on loopback"),
  );
}
