// Opt-in integration checks. Run after build and setup:studio, with Chrome installed.
import { studio, installed } from "../dist/studio.js";
import { Store } from "../dist/store.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
assert.ok(installed(), "Run npm run setup:studio");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const db = new Store();
const subject = "Nuclear fusion";
db.set(
  "active",
  String(
    db.add("course", subject, "/deep", {
      subject,
      units: ["Precalculus", "Rates", "Energy"].map((concept, i) => ({
        module: "Foundations",
        concept,
        objective: "Apply " + concept,
        requires: i ? [i] : [],
        lessons: ["Concept", "Transfer"],
      })),
    }),
  ),
);
try {
  for (const config of [
    { mode: "math", input: "x^2-5*x+6" },
    { mode: "python", id: "statistics" },
    { mode: "simulation", id: "projectile" },
    { mode: "simulation", id: "sampling" },
    { mode: "graph", global: false },
  ]) {
    let selected;
    const s = await studio(db, config, false, 900000, (n) => {
      selected = n;
    });
    try {
      const p = await browser.newPage({
        viewport: { width: 1200, height: 940 },
      });
      p.setDefaultTimeout(8000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.name));
      p.on("request", (req) => {
        if (!req.url().startsWith(s.url) && !req.url().startsWith("data:"))
          errors.push("unexpected request");
      });
      await p.goto(s.url);
      const snapshot = async (name) => {
        if (process.argv.includes("--screenshots"))
          await p.screenshot({ path: "docs/" + name + ".png" });
      };
      async function run(expected) {
        await p.click("#run");
        await p.waitForFunction(
          () =>
            !document.querySelector("#output").textContent.includes("Running"),
          null,
          { timeout: 28000 },
        );
        const out = await p.innerText("#output");
        assert.match(out, expected);
      }
      if (config.mode === "math") {
        for (const [input, action, result] of [
          ["x^2-5*x+6", "solve", /\{2, 3\}/],
          ["x^3", "derivative", /3\*x\*\*2/],
          ["sin(x)/x", "limit", /\n1$/],
          ["1/3+1/2", "simplify", /5\/6/],
          ["x", "integral", /x\*\*2\/2/],
          ["(x^2-1)/(x-1)", "solve", /\{-1\}/],
          ["[[1,2],[3,4]]", "determinant", /\n-2$/],
          ["1/0", "simplify", /zero/],
        ]) {
          await p.fill("#input", input);
          await p.selectOption("#action", action);
          await run(result);
          if (action === "solve" && input.startsWith("x"))
            await snapshot("math");
        }
      } else if (config.mode === "python") {
        async function edit(code) {
          await p.locator(".cm-content").click();
          await p.keyboard.press("Control+a");
          await p.keyboard.insertText(code);
        }
        await edit("answer = sum(values) / len(values)\nprint(answer)");
        await run(/PASS[\s\S]*PASS/);
        await snapshot("python");
        await p.click("#save");
        await p.waitForSelector("#msg:not(:empty)");
        assert.match(db.list("note")[0].body, /sum\(values\)/);
        for (const code of [
          "import js",
          "import os",
          'answer = open("study.db")',
          "answer = js.document",
          'answer = fetch("/")',
          'answer = js.fetch("https://example.org")',
          "while True: pass",
        ]) {
          await edit(code);
          await run(/Only assignments|Unsupported expression/);
        }
        await edit(
          "a = [" +
            Array(20).fill("123456789012").join(",") +
            "]\n" +
            "print(a)\n".repeat(16),
        );
        await run(/Output limit/);
        await p.click("#run");
        await p.click("#stop");
        assert.equal(await p.innerText("#output"), "Stopped.");
        assert.equal(
          await p.evaluate(
            () =>
              new Promise((resolve) => {
                const worker = new Worker("worker.js", { type: "module" });
                worker.onmessage = (e) => {
                  worker.terminate();
                  resolve(e.data.ok);
                };
                worker.postMessage({ mode: "bad" });
              }),
          ),
          false,
        );
      } else if (config.mode === "simulation") {
        const path = () => p.locator(".js-line").first().getAttribute("d");
        const before = await path();
        await p.click("#compare");
        await p.locator("input[type=range]").first().press("ArrowRight");
        assert.notEqual(await path(), before);
        await p.click("#reset");
        assert.equal(await path(), before);
        await snapshot(config.id);
        await p.click("#save");
        await p.waitForFunction(() =>
          document.querySelector("#save").textContent.startsWith("Saved"),
        );
        assert.match(db.list("note")[0].body, new RegExp(config.id));
      } else {
        await p.waitForSelector("#graph canvas");
        assert.match(await p.innerText("#details"), /Nuclear fusion/);
        await p.click("#details button");
        await p.waitForFunction(() =>
          document
            .querySelector("#details button")
            .textContent.startsWith("Choose"),
        );
        assert.equal(selected.unit, 1);
        await p.fill("#filter", "Rates");
      }
      assert.deepEqual(errors, []);
      console.log("Verified", config.mode, config.id ?? "");
      await p.close();
    } finally {
      s.close();
    }
  }
} finally {
  await browser.close();
}
