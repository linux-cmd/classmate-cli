import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Engine } from "../dist/engine.js";
import { Store } from "../dist/store.js";
import { sheet, verify } from "../dist/assessment.js";
import { course } from "../dist/learn.js";
const temp = () => join(mkdtempSync(join(tmpdir(), "cm02-")), "test.db");
function create(db, subject = "AP Statistics Units 1–3") {
  const units = (
    subject === "Fusion"
      ? ["Limits", "Rates", "Thermal energy"]
      : ["Variables", "Regression", "Sampling"]
  ).map((concept, i) => ({
    module: "Foundations",
    concept,
    objective: "Apply " + concept,
    requires: i ? [i] : [],
    lessons: ["Concept", "Transfer"],
  }));
  db.set(
    "active",
    String(db.add("course", subject, "/exam", { subject, units })),
  );
}
const q = {
  type: "MCQ",
  question: "Which variable is quantitative?",
  skill: "understanding",
  answer: "B",
  choices: ["School", "Age"],
  explanation: "Age measures time.",
  hint: "Consider units",
  rubric: "Correct category",
  calculation: "none",
  values: [],
};
const numeric = {
  ...q,
  type: "numeric",
  choices: [],
  calculation: "mean",
  values: [1, 5, 6],
  answer: "99",
};
const frq = {
  ...q,
  type: "FRQ",
  question: "Describe bias",
  choices: [],
  answer: "Discuss sampling bias.",
  rubric: "One point for an example",
};
const fake = (...responses) => ({
  ask: async () => {
    const next = responses.shift();
    if (!next) throw Error("interrupted");
    return typeof next === "string" ? next : JSON.stringify(next);
  },
});
test("mock AP exam edits, flags, restart, interruption during grading, topic feedback and idempotent XP", async () => {
  const path = temp(),
    db = new Store(path);
  create(db);
  const e = new Engine(db, fake({ questions: [q, numeric, frq] }));
  assert.doesNotMatch(await e.run("/test exam 3 0 1,2,3"), /Age measures/);
  await assert.rejects(e.run("/clue"));
  await assert.rejects(e.run("/pause"));
  await e.run("/respond B");
  await e.run("/respond A");
  await e.run("/flag");
  await e.run("/jump 2");
  db.db.close();
  const next = new Engine(new Store(path), fake());
  assert.match(await next.run("/paper"), /mean/);
  assert.equal(sheet(next.db).m.items[0].flag, true);
  await next.run("/respond 4");
  await next.run("/jump 3");
  await next.run("/respond selection");
  await assert.rejects(next.run("/submit"), /interrupted/);
  assert.equal(sheet(next.db).m.status, "grading");
  assert.equal(next.db.list("attempt").length, 0);
  const fixed = new Engine(
    next.db,
    fake({ score: 0.5, feedback: "Explain selection", uncertain: true }),
  );
  const report = await fixed.run("/paper");
  assert.match(report, /Revisit lesson 1/);
  assert.match(report, /Provisional/);
  assert.match(report, /Key: 4/);
  assert.equal(sheet(next.db).m.edits.length, 4);
  assert.equal(await fixed.run("/submit"), report);
  assert.equal(next.db.list("attempt").length, 3);
  assert.match(await fixed.run("/stats"), /15 XP/);
  const file = temp();
  next.db.backup(file);
  const restored = new Store();
  restored.restore(file);
  assert.equal(sheet(restored).m.status, "complete");
});
test("mock diagnostic identifies precalculus gap, focused remediation and independent lesson cache", async () => {
  const d = new Store();
  create(d, "Fusion");
  const e = new Engine(
    d,
    fake(
      "lesson one",
      "lesson two",
      {
        questions: [
          { ...q, question: "Limit of x at zero?", choices: ["1", "0"] },
        ],
      },
      "repair",
    ),
  );
  assert.equal(await e.run("/lesson 1.1"), "lesson one");
  assert.equal(await e.run("/lesson 1.2"), "lesson two");
  await e.run("/adjust advanced in 4 weeks");
  assert.equal(await e.run("/lesson 1.1"), "lesson one");
  await e.run("/test diagnostic 1 0 1");
  await e.run("/pause");
  await e.run("/paper");
  await e.run("/respond A");
  await e.run("/submit");
  assert.equal(course(d).marks[0], "retry");
  assert.equal(await e.run("/lesson"), "repair");
  assert.equal(d.list("attempt").length, 1);
});
test("timed expiry locks previous answers and excludes late edits", async () => {
  const db = new Store();
  create(db);
  const e = new Engine(db, fake({ questions: [q] }));
  await e.run("/test exam 1 20");
  const { row, m } = sheet(db);
  db.update(row, "", { ...m, deadline: Date.now() - 1 });
  assert.match(await e.run("/respond B"), /Unanswered/);
  assert.equal(sheet(db).m.edits.length, 0);
});
test("reject ambiguous options and impossible keys, recompute statistics", () => {
  assert.throws(() => verify({ ...q, choices: ["A", " a "] }, 1));
  assert.throws(() => verify({ ...q, answer: "Z" }, 1));
  assert.equal(verify(numeric, 1).answer, "4");
});
