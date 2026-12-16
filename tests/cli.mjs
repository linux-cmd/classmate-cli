import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
test("one-shot launcher saves a note and reopens after restart without a provider", () => {
  const dir = mkdtempSync(join(tmpdir(), "classmate-cli-"));
  const run = (...args) =>
    execFileSync(process.execPath, ["dist/main.js", ...args], {
      encoding: "utf8",
      env: { ...process.env, CLASSMATE_HOME: dir },
    });
  assert.match(run("/note", "Velocity demo"), /Note #1/);
  assert.match(run("/search", "Velocity"), /#1/);
  assert.match(run("/open", "1"), /Velocity demo/);
  assert.match(run("--help"), /\/test exam/);
});
