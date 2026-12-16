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
