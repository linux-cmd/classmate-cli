import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { Engine } from "../dist/engine.js";
import { Store } from "../dist/store.js";
import { discover } from "../dist/research.js";
test("mock syllabus, active path and FSRS state survive restore while provider selection is cleared", async () => {
  const dir = mkdtempSync(join(tmpdir(), "study-")),
    file = join(dir, "test.json"),
    doc = join(dir, "course.txt");
  writeFileSync(doc, "Compare mean and median.");
  const e = new Engine(new Store(), {
    async ask(input) {
      assert.match(input, /Compare mean/);
      return JSON.stringify({
        subject: "Stats",
        units: ["Mean", "Median"].map((concept) => ({
          concept,
          requires: [],
          objective: "Calculate",
          module: "Data",
        })),
      });
    },
  });
  await e.run("/import " + doc);
  await e.run("/exam #1 Statistics");
  await e.run("/skip 1");
  await e.run("/card Q | A");
  await e.run("/flip");
  await e.run("/rate 3");
  await e.run("/backup " + file);
  const next = new Engine(new Store());
  await next.run("/restore REPLACE " + file);
  assert.match(await next.run("/resume"), /lesson 2/);
  assert.match(await next.run("/stats"), /3 XP/);
  assert.equal(next.name, "Offline");
  const data = JSON.parse(readFileSync(file, "utf8"));
  data.rows.find((r) => r.kind === "card").meta = "{}";
  writeFileSync(file, JSON.stringify(data));
  assert.throws(() => next.db.restore(file));
  assert.match(await next.run("/stats"), /3 XP/);
});
test("SearXNG fixture retains actual hit URLs, rejects external configuration", async (t) => {
  const server = createServer((req, res) =>
    res.end(
      JSON.stringify({
        results: [
          {
            title: "Source",
            url: "https://example.org/paper",
            content: "Snippet",
          },
        ],
      }),
    ),
  );
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => server.close());
  const signal = new AbortController().signal;
  assert.equal(
    (
      await discover(
        "math",
        signal,
        "http://127.0.0.1:" + server.address().port,
      )
    )[0].url,
    "https://example.org/paper",
  );
  await assert.rejects(discover("math", signal, "https://example.org"));
});
