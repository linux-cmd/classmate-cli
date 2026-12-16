import { manage } from "./studio.js";
import { visual, type Template } from "./templates.js";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { readFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import katex from "katex";
import open from "open";
const require = createRequire(import.meta.url);
const css = require.resolve("katex/dist/katex.min.css");
export async function lab(
  formula: string,
  launch = true,
  spec: Template = { kind: "quadratic" },
) {
  const prefix = "/" + randomBytes(24).toString("hex") + "/";
  const equations: Record<string, string> = {
    normal: String.raw`f(x)=\frac{1}{\sigma\sqrt{2\pi}}e^{-x^2/(2\sigma^2)}`,
    quadratic: "y=ax^2+2x+1",
    circle: "x^2+y^2=1",
    sine: String.raw`y=\sin(\omega x)`,
    oscillator: String.raw`x(t)=e^{-bt}\cos(4t)`,
    histogram: String.raw`n=\sum_i f_i`,
  };
  const expression = formula || equations[spec.kind] || "";
  const math = katex.renderToString(expression.slice(0, 1500), {
    displayMode: true,
    trust: false,
    maxExpand: 250,
    maxSize: 12,
    throwOnError: true,
  });
  const { html: panel, demo } = formula ? { html: "", demo: "" } : visual(spec);
  const html = `<!doctype html><meta charset=utf-8><title>ClassMate · Laboratory</title><link rel="stylesheet" href="math.css"><style>body{margin:6vh auto;width:min(90%,880px);font:18px system-ui;background:#18191c;color:#eee}small{letter-spacing:.2em}section{background:#26272b;padding:20px;overflow:auto;margin:24px 0}output{margin-left:16px}#graph{height:450px}input{width:60%;accent-color:white}</style><small>CLASSMATE / LABORATORY</small>${expression ? "<section>" + math + "</section>" : ""}${panel}`;
  let host = "";
  const server = createServer((req, res) => {
    const path = req.url ?? "";
    const reject = () => {
      res.writeHead(404);
      res.end();
    };
    if (
      req.method !== "GET" ||
      req.headers.host !== host ||
      !path.startsWith(prefix) ||
      (req.headers.origin && req.headers.origin !== "http://" + host)
    )
      return reject();
    managed.touch();
    const file = path.slice(prefix.length);
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'",
    );
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    function send(type: string, data: string | Buffer) {
      res.setHeader("Content-Type", type);
      res.end(data);
    }
    if (!file) return send("text/html; charset=utf-8", html);
    if (file === "demo.js") return send("text/javascript", demo);
    if (file === "plot.js")
      return send(
        "text/javascript",
        readFileSync(require.resolve("plotly.js-strict-dist-min")),
      );
    if (file === "math.css") return send("text/css", readFileSync(css));
    if (
      /^fonts\/KaTeX_[\w-]+\.woff2$/.test(file) &&
      existsSync(join(dirname(css), file))
    )
      return send("font/woff2", readFileSync(join(dirname(css), file)));
    reject();
  });
  await new Promise<void>((resolve, reject) =>
    server.once("error", reject).listen(0, "127.0.0.1", resolve),
  );
  const addr = server.address();
  if (!addr || typeof addr === "string") throw Error("No local port");
  host = "127.0.0.1:" + addr.port;
  const url = "http://" + host + prefix;
  const managed = manage(server, 120000);
  if (launch) {
    try {
      await open(url);
    } catch (e) {
      server.close();
      throw e;
    }
  }
  return { server, url };
}
