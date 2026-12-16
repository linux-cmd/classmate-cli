import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import { render } from "ink-testing-library";
import { createElement } from "react";
import { Engine } from "../dist/engine.js";
import { Store } from "../dist/store.js";
import { App } from "../dist/ui.js";
test("menu-only course creation, curriculum and first lesson", async (t) => {
  const e = new Engine(new Store(), {
    ask: async (input, s, d, schema) =>
      schema
        ? JSON.stringify({
            subject: "Fusion",
            units: ["Limits", "Rates"].map((concept) => ({
              module: "Math",
              concept,
              objective: "Apply",
              requires: [],
            })),
          })
        : "A derivative measures change.",
  });
  const ui = render(createElement(App, { engine: e }));
  t.after(() => ui.unmount());
  async function key(s) {
    ui.stdin.write(s);
    await wait(65);
  }
  await wait(80);
  await key("\t");
  await key("\r");
  for (const v of [
    "Fusion",
    "Precalculus",
    "Advanced",
    "Flexible",
    "4h",
    "Examples",
  ]) {
    await key(v);
    await key("\r");
  }
  assert.match(ui.lastFrame(), /Continue recommended/);
  await key("\r");
  assert.match(ui.lastFrame(), /derivative/);
  await key("\x0b");
  await key("settings");
  assert.match(ui.lastFrame(), /Go to +Settings/);
});
test("menu-only exam configuration, choice navigation and confirmed submission", async (t) => {
  const db = new Store();
  db.set(
    "active",
    String(
      db.add("course", "Stats", "/exam", {
        subject: "Stats",
        units: ["Data", "Sampling"].map((concept) => ({
          concept,
          module: "Exam",
          objective: "Analyze",
          requires: [],
        })),
      }),
    ),
  );
  const engine = new Engine(db, {
    ask: async () =>
      JSON.stringify({
        questions: ["First item", "Second item"].map((question) => ({
          question,
          type: "MCQ",
          choices: ["One", "Two"],
          answer: "A",
          rubric: "Select one",
          explanation: "Reference key",
          hint: "Think",
          skill: "recall",
          calculation: "none",
          values: [],
        })),
      }),
  });
  const ui = render(createElement(App, { engine }));
  t.after(() => ui.unmount());
  const key = async (s) => {
    ui.stdin.write(s);
    await wait(70);
  };
  const down = "\x1b[B",
    up = "\x1b[A",
    enter = "\r";
  await wait(90);
  for (const s of ["\t", "\t", "\t", down, down, enter]) await key(s);
  assert.match(ui.lastFrame(), /Configure exam/);
  for (const s of ["2", "0", "all", "MCQ"]) {
    await key(s);
    await key(enter);
  }
  assert.match(ui.lastFrame(), /First item/);
  assert.doesNotMatch(ui.lastFrame(), /Reference key/);
  for (const s of [enter, down, down, enter]) await key(s);
  assert.match(ui.lastFrame(), /Second item/);
  for (const s of [enter, up, enter, down, enter]) await key(s);
  assert.match(ui.lastFrame(), /100% measured/);
  assert.equal(db.list("attempt").length, 2);
});
