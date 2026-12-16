import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { readFileSync, existsSync } from "node:fs";
import { randomBytes } from "node:crypto";
import katex from "katex";
import open from "open";
const require = createRequire(import.meta.url);
const css = require.resolve("katex/dist/katex.min.css");
export async function lab(formula: string, launch = true) {
  const prefix = "/" + randomBytes(24).toString("hex") + "/";
  const math = katex.renderToString(formula.slice(0, 1500), {
    displayMode: true,
    trust: false,
    maxExpand: 250,
    maxSize: 12,
    throwOnError: true,
  });
  const html = `<!doctype html><meta charset=utf-8><title>ClassMate · Laboratory</title><link rel="stylesheet" href="math.css"><style>body{margin:6vh auto;width:min(90%,880px);font:18px system-ui;background:#18191c;color:#eee}small{letter-spacing:.2em}section{background:#26272b;padding:20px;overflow:auto;margin:24px 0}input{width:60%;accent-color:white}</style><small>CLASSMATE / LABORATORY</small><section>${math}</section><h2>Explore quadratics</h2><p>Change the curvature of y = ax² + 2x + 1</p><label>a <input type=range min=-3 max=3 step=.1 value=1><output>1</output></label><div id="graph"></div><script src="plot.js"></script><script src="demo.js"></script>`;
  const demo = `const a=document.querySelector('input'),x=Array.from({length:201},(_,i)=>i/20-5);function draw(){document.querySelector('output').value=a.value;Plotly.react('graph',[{x,y:x.map(v=>a.value*v*v+2*v+1),line:{color:'#eeeeee'}}],{paper_bgcolor:'#18191c',plot_bgcolor:'#18191c',font:{color:'#bbb'},yaxis:{range:[-30,30]}},{responsive:true,displaylogo:false})}a.oninput=draw;draw()`;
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
  const timer = setTimeout(() => server.close(), 120000);
  timer.unref();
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
