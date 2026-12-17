import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Store } from "../dist/store.js";
import { Engine } from "../dist/engine.js";
import { DatabaseSync } from "node:sqlite";
const dir = mkdtempSync(join(tmpdir(), "cm-"));
test("v1 copy migrates once, failed index creation rolls back version and data", () => {
  const path = join(dir, "old.db"),
    fresh = new Store(path);
  fresh.add("note", "old", "sample");
  fresh.db.exec(
    "drop table connected;drop index timeline;drop index courseLinks;pragma user_version=1",
  );
  fresh.db.close();
  const next = path + ".copy";
  copyFileSync(path, next);
  const d = new Store(next);
  assert.equal(d.find("sample")[0].title, "old");
  assert.equal(d.db.prepare("pragma user_version").get().user_version, 3);
  d.db.close();
  new Store(next).db.close();
  const legacy = new DatabaseSync(path);
  legacy.exec("create index courseLinks on records(at)");
  assert.throws(() => new Store(path));
  assert.equal(legacy.prepare("pragma user_version").get().user_version, 1);
  assert.equal(
    legacy
      .prepare("select count(*) n from sqlite_master where name='timeline'")
      .get().n,
    0,
  );
  legacy.close();
});
test("encrypted backup rejects tampering and wrong passphrase before replacement", () => {
  const d = new Store(),
    file = join(dir, "export"),
    pw = "just a fixture password";
  d.add("note", "letters", "secret sample");
  d.backup(file, pw);
  const raw = readFileSync(file, "utf8");
  assert.ok(!raw.includes("secret sample"));
  const other = new Store();
  other.add("note", "keep");
  assert.throws(() => other.restore(file, "incorrect password"));
  assert.equal(other.get(1).title, "keep");
  other.restore(file, pw);
  assert.equal(other.get(1).body, "secret sample");
  writeFileSync(
    file,
    raw.slice(0, 70) + (raw[70] === "A" ? "B" : "A") + raw.slice(71),
  );
  assert.throws(() => other.restore(file, pw));
});
test("mock identity, plan reauthorization, usage failure, explicit switch and disconnect", async () => {
  let sharing = false,
    limited = false,
    connected = true;
  const account = {
    getSession: async () => ({ sharing }),
    signIn: async () => ({ sharing }),
    disconnect: async () => {
      connected = false;
    },
  };
  const e = new Engine(
    new Store(),
    {
      models: async () => ["fixture"],
      ask: async () => {
        if (limited) throw { status: 429 };
        return "OK";
      },
    },
    account,
  );
  assert.match(await e.run("/login consent"), /Identity/);
  assert.equal(e.name, "Offline");
  sharing = true;
  await e.run("/login consent");
  limited = true;
  await assert.rejects(e.run("hello"));
  assert.equal(e.name, "ChatGPT");
  await e.run("/ollama");
  assert.equal(e.name, "Ollama");
  await e.run("/logout");
  assert.equal(connected, false);
});
