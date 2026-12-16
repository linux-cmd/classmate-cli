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
