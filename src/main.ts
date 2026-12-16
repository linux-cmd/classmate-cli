#!/usr/bin/env node
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.js";
import { Engine } from "./engine.js";
import { failure } from "./provider.js";
const dir = process.env.CLASSMATE_HOME || join(homedir(), ".classmate");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const engine = new Engine(new Store(join(dir, "study.db")));
const command = process.argv.slice(2).join(" ");
const controller = new AbortController();
process.once("SIGINT", () => controller.abort());
try {
  let streamed = false;
  const answer = await engine.run(
    command || "/history",
    controller.signal,
    (d) => {
      streamed = true;
      process.stdout.write(d);
    },
  );
  console.log(streamed ? "" : answer);
} catch (e) {
  console.error(failure(e));
  process.exitCode = 1;
}
