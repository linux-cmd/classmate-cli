import { randomBytes } from "node:crypto";
import { createServer, type Server } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { z } from "zod";
import open from "open";
import type { Store } from "./store.js";
import { course, key, meta, evidence } from "./learn.js";
import { experiments, exercises } from "./activities.js";
import { expression } from "./math.js";
const root = fileURLToPath(
  new URL("../.runtime/node_modules/pyodide/", import.meta.url),
);
const assets = [
  "pyodide.mjs",
  "pyodide.asm.mjs",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
  "sympy-1.14.0-py3-none-any.whl",
  "mpmath-1.4.1-py3-none-any.whl",
];
export const installed = () => assets.every((name) => existsSync(root + name));
const require = createRequire(import.meta.url);
export const sessions = new Set<Server>();
export function manage(server: Server, ttl = 900000) {
  sessions.add(server);
  const close = () => {
    server.close();
    server.closeAllConnections();
  };
  const timer = setTimeout(close, ttl);
  timer.unref();
  server.once("close", () => {
    clearTimeout(timer);
    sessions.delete(server);
  });
  return { close, touch: () => timer.refresh() };
}
export function stopLabs() {
  for (const s of sessions) {
    s.close();
    s.closeAllConnections();
  }
}
export function graph(db: Store, global: boolean) {
  const ev = evidence(db),
    nodes = [];
  for (const r of global ? db.list("course") : [course(db).r]) {
    const c = course(db, r.id);
    for (const [i, u] of c.p.units.entries()) {
      const skill = ev.get(key(c.p, i)) ?? {};
      const count = Object.values(skill).flat().length;
      const read = db
        .list("lesson")
        .some((a) => meta(a).course === r.id && meta(a).i === i);
      const status =
        c.marks[i] === "retry"
          ? "Review needed"
          : c.marks[i] === "pass"
            ? "Mastered (estimate)"
            : count
              ? "Practiced"
              : read
                ? "Introduced"
                : "Unstudied";
      nodes.push({
        id: r.id + "-" + i,
        course: r.id,
        unit: i + 1,
        title: u.concept,
        objective: u.objective,
        subject: c.p.subject,
        status,
        count,
        next: c.next === i,
        requires: u.requires.map((n) => r.id + "-" + (n - 1)),
      });
    }
  }
  return nodes;
}
const config = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("math"), input: z.string().max(300) }),
  z.object({
    mode: z.literal("python"),
    id: z.enum(exercises),
    code: z.string().max(2400).optional(),
  }),
  z.object({ mode: z.literal("simulation"), id: z.enum(experiments) }),
  z.object({ mode: z.literal("graph"), global: z.boolean() }),
]);
export async function studio(
  db: Store,
  raw: unknown,
  launch = true,
  ttl = 900000,
  onSelect?: (node: { course: number; unit: number }) => void,
) {
  const data = config.parse(raw),
    available = installed();
  if (data.mode === "math" && !data.input.startsWith("["))
    expression(data.input);
  const nodes = data.mode === "graph" ? graph(db, data.global) : [];
  if (data.mode === "graph" && !nodes.length)
    throw Error("Create a course to explore its concepts");
  const prefix = "/" + randomBytes(24).toString("hex") + "/",
    ticket = randomBytes(24).toString("hex");
  let host = "";
  const payload = JSON.stringify({
    canSelect: !!onSelect,
    ...data,
    nodes,
    available,
    ticket,
  }).replaceAll("<", "\\u003c");
  const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ClassMate · Studio</title><link rel="stylesheet" href="math.css"><style>
*{box-sizing:border-box}body{color:#eee;background:#101113;margin:4vh auto;width:min(94%,1050px);font:16px/1.55 system-ui}header,nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}nav+nav{margin-top:12px}header{letter-spacing:.18em;font-size:12px;border-bottom:1px solid #393b40;padding-bottom:18px;justify-content:space-between}h1{font-size:32px;letter-spacing:-.03em;margin-bottom:6px}p,small,label{color:#bfc1c6}section,#editor{padding:20px;background:#1c1e21;border:1px solid #33363c;border-radius:12px;margin:16px 0}button,input,select{font:inherit;color:inherit;background:#24262a;border:1px solid #484a50;border-radius:7px;padding:8px 14px}button{cursor:pointer}button:hover,button:focus-visible,#run{background:#f1f1f1;color:#141414}input[type=text]{flex:1;min-width:200px}input[type=range]{accent-color:white;width:100%}label{flex:1}pre{white-space:pre-wrap;overflow-wrap:anywhere}.cm-editor{font-size:16px}#graph{height:385px}#notation{overflow:auto}.cm-content{min-height:130px}</style>
<header>CLASSMATE / LABORATORY<button id="close">Close session</button></header><main></main><script type="application/json" id="data">${payload}</script><script src="plot.js"></script><script type="module" src="client.js"></script>`;
  const server = createServer(async (req, res) => {
    const reject = () => {
      res.writeHead(404);
      res.end();
    };
    const path = req.url ?? "";
    if (
      req.headers.host !== host ||
      !path.startsWith(prefix) ||
      (req.headers.origin && req.headers.origin !== "http://" + host)
    )
      return reject();
    const file = path.slice(prefix.length);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    function send(type: string, v: Buffer | string) {
      res.setHeader("Content-Type", type);
      res.end(v);
    }
    try {
      if (
        req.method === "POST" &&
        req.headers.origin === "http://" + host &&
        req.headers["x-classmate"] === ticket
      ) {
        if (file === "close") {
          res.end("Closed");
          setImmediate(managed.close);
          return;
        }
        if (file === "touch") {
          managed.touch();
          res.end("OK");
          return;
        }
        if (file === "select" && data.mode === "graph" && onSelect) {
          const node = nodes.find((n) => n.id === req.headers["x-concept"]);
          if (!node) return reject();
          onSelect({ course: node.course, unit: node.unit });
          res.end("Choose Open selected concept in ClassMate.");
          return;
        }
        if (file !== "save" || data.mode === "graph") return reject();
        let body = "";
        req.setEncoding("utf8");
        for await (const c of req) {
          body += c;
          if (body.length > 18000) return reject();
        }
        const content = z
          .string()
          .trim()
          .min(1)
          .max(data.mode === "python" ? 2400 : 12000)
          .parse(body);
        const id = db.add(
          "note",
          "Studio · " +
            (data.mode === "python" ? "Python " + data.id : data.mode),
          content,
          {
            studio: data.mode,
            exercise: data.mode === "python" ? data.id : undefined,
          },
        );
        res.end("Saved note #" + id);
        return;
      }
      if (req.method !== "GET") return reject();
      if (!file) return send("text/html; charset=utf-8", page);
      if (["client.js", "worker.js"].includes(file))
        return send(
          "text/javascript",
          readFileSync(new URL("./web/" + file, import.meta.url)),
        );
      if (file === "plot.js")
        return send(
          "text/javascript",
          readFileSync(require.resolve("plotly.js-strict-dist-min")),
        );
      if (file === "math.css")
        return send(
          "text/css",
          readFileSync(require.resolve("katex/dist/katex.min.css")),
        );
      if (/^fonts\/KaTeX_[\w-]+\.woff2$/.test(file))
        return send(
          "font/woff2",
          readFileSync(require.resolve("katex/dist/" + file)),
        );
      if (
        available &&
        assets.includes(file) &&
        ["math", "python"].includes(data.mode)
      )
        return send(
          file.endsWith("mjs")
            ? "text/javascript"
            : file.endsWith("wasm")
              ? "application/wasm"
              : file.endsWith("json")
                ? "application/json"
                : "application/octet-stream",
          readFileSync(root + file),
        );
      reject();
    } catch {
      reject();
    }
  });
  const managed = manage(server, ttl);
  await new Promise<void>((ok, no) =>
    server.once("error", no).listen(0, "127.0.0.1", ok),
  );
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("Missing port");
  host = "127.0.0.1:" + addr.port;
  const url = "http://" + host + prefix;
  if (launch)
    try {
      await open(url);
    } catch (e) {
      managed.close();
      throw e;
    }
  return { server, url, ...managed };
}
