import { stripVTControlCharacters as strip } from "node:util";
import width from "string-width";
import test from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { Engine } from "../dist/engine.js";
import { Store } from "../dist/store.js";
import { visual } from "../dist/templates.js";
import { lab } from "../dist/lab.js";
import { App } from "../dist/ui.js";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { course } from "../dist/learn.js";
import { pace } from "../dist/insights.js";
test("lab rejects executable templates and escapes document content", async (t) => {
  assert.throws(() => visual({ kind: "eval", program: "1" }));
  assert.throws(() => visual({ kind: "histogram", values: ["<img>"] }));
  const { server, url } = await lab("", false, {
    kind: "document",
    text: "<script>example()</script>",
  });
  t.after(() => server.close());
  const r = await fetch(url);
  assert.match(r.headers.get("content-security-policy"), /default-src 'none'/);
  assert.match(await r.text(), /&lt;script&gt;/);
  assert.equal((await fetch(url, { method: "POST" })).status, 404);
});
test("small terminal, inline editing and menu backup masking", async (t) => {
  const d = new Store(),
    ui = render(createElement(App, { engine: new Engine(d) }));
  t.after(() => ui.unmount());
  const key = async (s) => {
    ui.stdin.write(s);
    await wait(60);
  };
  await wait(70);
  Object.defineProperty(ui.stdout, "columns", { value: 54 });
  Object.defineProperty(ui.stdout, "rows", { value: 17 });
  ui.stdout.emit("resize");
  await wait(100);
  assert.ok(!ui.lastFrame().includes("CLASSMATE"));
  assert.ok(ui.lastFrame().split("\n").length <= 17);
  await key("/note hllo");
  for (let i = 0; i < 3; i++) await key("\x1b[D");
  await key("e");
  await key("\r");
  assert.equal(d.list("note")[0].body, "hello");
  await key("\x1b[Z");
  await key("\x1b[A");
  await key("\r");
  await key("fixture");
  await key("\r");
  await key("masked-secret");
  assert.doesNotMatch(ui.lastFrame(), /masked-secret/);
  assert.match(ui.lastFrame(), /•/);
});
test("prior results transfer but rigorous study needs application and weak work takes priority", async () => {
  const db = new Store(),
    p = {
      subject: "Math",
      units: ["Limits", "Rates"].map((concept, i) => ({
        concept,
        module: "Math",
        objective: "Apply",
        requires: i ? [1] : [],
      })),
    };
  const old = db.add("course", "Review", "/deep", p),
    id = db.add("course", "Advanced 2030-01-10", "/deep", p);
  db.set("active", String(id));
  db.add("attempt", "math / limits", "", {
    course: old,
    score: 1,
    skill: "recall",
    xp: 10,
  });
  assert.equal(course(db, old).marks[0], "pass");
  assert.equal(course(db).marks[0], "extend");
  db.add("attempt", "math / limits", "", {
    course: id,
    score: 1,
    skill: "application",
    xp: 10,
  });
  assert.equal(course(db).next, 1);
  assert.match(pace(db, Date.parse("2030-01-01")), /1 remaining/);
  db.add("attempt", "math / limits", "", {
    course: id,
    score: 0,
    skill: "application",
    xp: 0,
  });
  assert.equal(course(db).next, 0);
});

function workspace(t) {
  const db = new Store();
  const ui = render(createElement(App, { engine: new Engine(db) }));
  t.after(() => {
    ui.unmount();
    db.db.close();
  });
  const frame = () => strip(ui.lastFrame());
  const key = async (s) => {
    ui.stdin.write(s);
    await wait(90);
  };
  return { db, ui, key, frame };
}
test("Laboratory menu runs offline statistics and saves the result", async (t) => {
  const { db, key, frame } = workspace(t);
  await wait(100);
  for (let i = 0; i < 5; i++) await key("\t");
  assert.match(frame(), /Mathematics Studio/);
  await key("\r");
  assert.match(frame(), /Sample statistics/);
  await key("\x1b[B");
  await key("\r");
  await key("1 2 3");
  await key("\r");
  assert.match(frame(), /Sample SD 1/);
  await key("\r");
  assert.match(db.list("note")[0].body, /Mean 2/);
});
test("Ink reflows stored Markdown on resize and scrolls to the last line", async (t) => {
  const { db, ui, key, frame } = workspace(t);
  const raw =
    "## Slope $x^2$\n\n- **First**\n  - 中文 🧠\n\n" +
    "A wrapped paragraph with $\\alpha_2$ and an example.\n\n".repeat(10) +
    "Final result";
  const id = db.add("chat", "Example", raw);
  await wait(100);
  await key("/open " + id);
  await key("\r");
  for (const cols of [54, 100, 78, 42]) {
    Object.defineProperty(ui.stdout, "columns", {
      value: cols,
      configurable: true,
    });
    Object.defineProperty(ui.stdout, "rows", { value: 19, configurable: true });
    ui.stdout.emit("resize");
    await wait(120);
    const lines = frame().split("\n");
    assert.ok(lines.length <= 19);
    assert.ok(lines.every((line) => width(line) <= cols));
    assert.match(frame(), /Slope x²/);
    assert.doesNotMatch(frame(), /##|\*\*|\\alpha/);
  }
  for (let i = 0; i < 15 && !frame().includes("Final result"); i++)
    await key("\x1b[6~");
  assert.match(frame(), /Final result/);
  assert.equal(db.get(id).body, raw);
});

test("A reopened lesson offers tools and preserves the reader position", async (t) => {
  const { db, key, frame } = workspace(t);
  const id = db.add(
    "lesson",
    "Change",
    "## Local gradient\n" + "A line of the lesson.\n".repeat(45),
  );
  await wait(100);
  await key("/open " + id);
  await key("\r");
  await key("\x1b[6~");
  const current = frame();
  assert.match(current, /Mathematics Studio/);
  await key("\r");
  assert.match(frame(), /Return to study/);
  await key("\r");
  assert.equal(frame(), current);
});
