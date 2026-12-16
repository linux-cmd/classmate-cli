import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { setTimeout as pause } from "node:timers/promises";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { App, clean } from "../dist/ui.js";
import { Store } from "../dist/store.js";
import { Engine } from "../dist/engine.js";
import { validate, due } from "../dist/learn.js";
import { failure, provider } from "../dist/provider.js";
import { lab } from "../dist/lab.js";
const dir = mkdtempSync(join(tmpdir(), "classmate-"));
const plan = {
  subject: "Physics",
  units: [
    {
      module: "Math",
      concept: "Limits",
      requires: [],
      objective: "Understand change",
    },
    {
      module: "Fusion",
      concept: "Rates",
      requires: [1],
      objective: "Apply rates",
    },
  ],
};
const quiz = {
  question: "Which is quantitative?",
  answer: "B",
  type: "MCQ",
  choices: ["Route", "Travel time"],
  skill: "understanding",
  hint: "Consider units",
  explanation: "Time is measured.",
};
function mock(...values) {
  return {
    async ask(input, signal, delta) {
      signal.throwIfAborted();
      const v = values.shift();
      assert.ok(v);
      if (typeof v === "string") {
        delta(v);
        return v;
      }
      return JSON.stringify(v);
    },
  };
}
test("mock Quick Learn streams, persists and recovers after restart", async () => {
  const path = join(dir, "study.db"),
    e = new Engine(new Store(path), mock("Lift"));
  let seen = "";
  await e.run("How do airplanes fly?", undefined, (x) => (seen += x));
  assert.match(seen, /NASA Glenn/);
  assert.match(seen, /generated explanation\nLift$/);
  e.db.db.close();
  const next = new Engine(new Store(path));
  assert.match(await next.run("/history"), /airplanes/);
  assert.match(await next.run("/open 1"), /Lift/);
});
test("mock fusion course resumes with cached lessons and no unearned mastery", async () => {
  const path = join(dir, "fusion.db"),
    e = new Engine(new Store(path), mock(plan, "Lesson"));
  await e.run("/deep Nuclear fusion from precalculus");
  await e.run("/lesson");
  e.db.db.close();
  const next = new Engine(new Store(path));
  assert.match(await next.run("/resume"), /0\/2/);
  assert.equal(await next.run("/lesson"), "Lesson");
  assert.match(await next.run("/skip 1"), /lesson 2/);
  assert.throws(() =>
    validate({ ...plan, units: [{ ...plan.units[0], requires: [1] }] }),
  );
});
test("mock AP Statistics exam, grade once, evidence, FSRS and XP", async () => {
  const e = new Engine(
    new Store(),
    mock(
      {
        ...plan,
        subject: "Statistics",
        units: [{ ...plan.units[0], concept: "Data" }, plan.units[1]],
      },
      quiz,
      quiz,
    ),
  );
  await e.run("/exam AP Statistics Units 1–3");
  await e.run("/quiz 1 MCQ 90s");
  assert.match(await e.run("/hint"), /units/);
  assert.match(await e.run("/answer B"), /100%/);
  await assert.rejects(e.run("/answer B"));
  assert.match(await e.run("/knowledge"), /understanding 100%/);
  assert.match(await e.run("/resume"), /lesson 2/);
  await e.run("/quiz 1");
  await e.run("/answer B");
  assert.match(await e.run("/stats"), /10 XP/);
  assert.equal(due(e.db).length, 1);
  await e.run("/flip");
  await e.run("/rate 3");
  assert.equal(due(e.db).length, 0);
  assert.match(await e.run("/stats"), /13 XP/);
});
test("mock numeric tolerance, provisional rubric and weak topic", async () => {
  const e = new Engine(
    new Store(),
    mock(
      plan,
      { ...quiz, type: "numeric", answer: "3", choices: [] },
      { ...quiz, type: "FRQ", choices: [] },
      { score: 0.4, feedback: "Try again" },
    ),
  );
  await e.run("/deep math");
  await e.run("/quiz 1");
  assert.match(await e.run("/answer 3.000001"), /100%/);
  await e.run("/quiz 2");
  assert.match(await e.run("/answer test"), /Provisional/);
  assert.match(await e.run("/resume"), /retry/);
});
test("document, editable notes, FTS, backup and rollback", async () => {
  const path = join(dir, "lecture.md"),
    file = join(dir, "backup.json"),
    e = new Engine(new Store());
  writeFileSync(path, "# Plasma");
  await e.run("/import " + path);
  await e.run("/note idea");
  await e.run("/edit 2 plasma waves");
  assert.equal(e.db.find("plasma").length, 2);
  e.db.set("provider", "private sentinel");
  await e.run("/backup " + file);
  const raw = readFileSync(file, "utf8");
  assert.ok(!raw.includes("private sentinel"));
  await e.run("/delete 1 DELETE");
  await e.run("/restore REPLACE " + file);
  assert.equal(e.db.find("plasma").length, 2);
  const bad = JSON.parse(raw);
  bad.rows.push(bad.rows[0]);
  writeFileSync(file, JSON.stringify(bad));
  assert.throws(() => e.db.restore(file));
  assert.equal(e.db.find("plasma").length, 2);
});
test("disconnected, simulated plan limit and cancellation keep prior work", async () => {
  const e = new Engine(new Store());
  await assert.rejects(e.run("teach"), /Choose/);
  e.db.add("chat", "prior");
  const limited = new Engine(e.db, {
    ask() {
      throw { status: 429 };
    },
  });
  await assert.rejects(limited.run("teach"), (err) =>
    failure(err).includes("/usage"),
  );
  assert.equal(limited.name, "Offline");
  await assert.rejects(
    new Engine(e.db, mock("unused")).run("question", AbortSignal.abort()),
  );
  assert.equal(e.db.list("chat").length, 1);
});
test("Ollama protocol cancels mid-stream against local fixture", async (t) => {
  const server = createServer((req, res) => {
    if (req.url === "/api/tags")
      res.end(JSON.stringify({ models: [{ name: "example" }] }));
    else res.write(JSON.stringify({ message: { content: "stream" } }) + "\n");
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const ai = provider(
      "Ollama",
      "auto",
      "http://127.0.0.1:" + server.address().port,
    ),
    ac = new AbortController();
  await assert.rejects(
    ai.ask("hi", AbortSignal.any([ac.signal, AbortSignal.timeout(2000)]), () =>
      ac.abort(),
    ),
  );
  assert.ok(ac.signal.aborted);
});
test("lab protects formula, scripts and local origin", async (t) => {
  const { server, url } = await lab("x^2", false);
  t.after(() => server.close());
  assert.equal((await fetch(new URL("/", url))).status, 404);
  assert.equal(
    (await fetch(url, { headers: { Origin: "https://example.com" } })).status,
    404,
  );
  assert.match(await (await fetch(url)).text(), /katex/);
  assert.equal((await fetch(url + "plot.js")).status, 200);
});
test("Ink dashboard, navigation and command input", async () => {
  const engine = new Engine(new Store()),
    ui = render(createElement(App, { engine }));
  try {
    await pause(60);
    assert.match(ui.lastFrame(), /CLASSMATE/);
    ui.stdin.write("\t");
    await pause(60);
    assert.match(ui.lastFrame(), /Build a path/);
    ui.stdin.write("/note hello");
    await pause(60);
    ui.stdin.write("\r");
    await pause(80);
    assert.equal(engine.db.list("note")[0].body, "hello");
    assert.equal(clean("\x1b[31mred"), "red");
  } finally {
    ui.unmount();
  }
});
