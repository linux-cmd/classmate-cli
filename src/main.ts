#!/usr/bin/env node
import { stripVTControlCharacters as clean } from "node:util";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { Store } from "./store.js";
import { Engine } from "./engine.js";
import { failure } from "./provider.js";
const dir = process.env.CLASSMATE_HOME || join(homedir(), ".classmate");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const engine = new Engine(new Store(join(dir, "study.db")));
const command =
  process.argv[2] === "--help" ? "/commands" : process.argv.slice(2).join(" ");
if (!command && process.stdin.isTTY) {
  (await import("./ui.js")).launch(engine);
} else {
  const controller = new AbortController();
  process.once("SIGINT", () => controller.abort());
  try {
    let streamed = false;
    const answer = await engine.run(
      command || "/history",
      controller.signal,
      (d) => {
        streamed = true;
        process.stdout.write(clean(d).replaceAll("\x1b", ""));
      },
    );
    console.log(streamed ? "" : clean(answer));
  } catch (e) {
    console.error(clean(failure(e)));
    process.exitCode = 1;
  }
}
