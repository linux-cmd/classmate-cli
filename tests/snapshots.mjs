import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { service } from "../snapshot-server.mjs";
import { Snapshots, pair } from "../dist/snapshots.js";
import { Store } from "../dist/store.js";
import { school, example, connectSchool } from "../dist/school.js";
import { addTask, planFor } from "../dist/planner.js";
import { channels, verifyFile } from "../dist/releases.js";
const secret = randomBytes(32).toString("hex"),
  pw = randomBytes(18).toString("hex");
async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), "classmate-pair-")),
    server = service(dir, secret);
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const port = server.address().port;
  return { dir, port, client: (d) => new Snapshots(d, port, secret) };
}
test("Encrypted two-device snapshots, divergent edits and separate recovery", async (t) => {
  const { dir, client, port } = await setup(t);
  const a = new Store(),
    b = new Store(),
    A = client(a),
    B = client(b);
  const s = new AbortController().signal;
  a.add("note", "private-topic", "private example");
  a.set("speechOutput", "audio1");
  b.set("speechOutput", "audio2");
  connectSchool(a, example());
  addTask(a, {
    title: "study",
    minutes: 30,
    id: "one",
    priority: 2,
    due: null,
  });
  addTask(a, {
    title: "school item",
    minutes: 40,
    id: "two",
    priority: 1,
    source: school(a).items[0].key,
    due: null,
  });
  assert.equal(await A.push(pw, s), 1);
  assert.doesNotMatch(
    readFileSync(join(dir, "1.cm"), "utf8"),
    /private-topic|audio1|school item/,
  );
  await assert.rejects(new Snapshots(b, port, "x".repeat(36)).head(s), /401/);
  await assert.rejects(B.pull("invalid password", s), /damaged/);
  assert.equal(await B.pull(pw, s), 1);
  assert.equal(b.pref("speechOutput"), "audio2");
  assert.equal(b.list("note")[0].body, "private example");
  assert.equal(school(b), undefined);
  assert.equal(planFor(b).tasks.length, 1);
  a.add("note", "A", "left");
  b.add("note", "B", "right");
  await A.push(pw, s);
  await assert.rejects(B.push(pw, s), /conflict/);
  await assert.rejects(B.pull(pw, s), /conflict/);
  assert.equal(b.list("note")[0].body, "right");
  assert.equal(a.list("note")[0].body, "left");
  const copy = join(dir, "recovery");
  await B.recover(1, copy, pw, s);
  const check = new Store();
  check.restore(copy, pw);
  assert.equal(check.list("note").length, 1);
  assert.equal(pair(b).revision, 1);
});
test("Aborts, stale writers, changed ciphertext and invalid references preserve both sides", async (t) => {
  const { client, dir, port } = await setup(t),
    a = new Store(),
    b = new Store();
  const s = new AbortController().signal;
  a.add("note", "A", "original");
  await assert.rejects(client(a).push(pw, AbortSignal.abort()));
  assert.deepEqual(readdirSync(dir), []);
  await client(a).push(pw, s);
  const path = join(dir, "1.cm"),
    data = readFileSync(path, "utf8");
  assert.equal(
    (
      await fetch("http://127.0.0.1:" + port + "/v1/head", {
        method: "PUT",
        body: data,
        headers: { Authorization: "Bearer " + secret, "If-Match": '"0"' },
      })
    ).status,
    412,
  );
  writeFileSync(path, data.slice(0, 24) + "AAAAAA" + data.slice(30));
  await assert.rejects(client(b).pull(pw, s));
  assert.equal(b.list("note").length, 0);
  assert.equal(pair(b), undefined);
  assert.throws(() =>
    a.replace(
      JSON.stringify({
        version: 1,
        rows: [
          {
            id: 7,
            title: "bad",
            kind: "lesson",
            meta: '{"course":1,"i":0}',
            at: 1,
            body: "bad",
          },
        ],
      }),
      true,
    ),
  );
  assert.equal(a.list("note")[0].body, "original");
});
test("Only official release assets with a matching local digest pass", async () => {
  const name = "ClassMate-0.4.0-preview.1-win-x64.exe",
    path = join(mkdtempSync(join(tmpdir(), "cm-file-")), name);
  writeFileSync(path, "fixture");
  const asset = {
    name,
    browser_download_url:
      "https://github.com/linux-cmd/classmate-cli/releases/download/v0.4.0-preview.1/" +
      name,
    digest: "sha256:" + createHash("sha256").update("fixture").digest("hex"),
  };
  const data = [
    {
      tag_name: "v0.4.0-preview.1",
      prerelease: true,
      draft: false,
      body: "",
      assets: [asset],
    },
  ];
  assert.equal(channels(data, false).length, 0);
  assert.match(
    await verifyFile(path, channels(data, true)[0].asset),
    /matches/,
  );
  writeFileSync(path, "tampered");
  await assert.rejects(verifyFile(path, asset), /mismatch/);
  asset.browser_download_url = "https://wrong.example/file";
  assert.equal(channels(data, true)[0].asset, undefined);
});

test("Two simultaneous writers cannot replace the same revision", async (t) => {
  const { client, dir } = await setup(t),
    s = new AbortController().signal;
  const a = new Store(),
    b = new Store();
  a.add("note", "A", "first");
  b.add("note", "B", "second");
  const result = await Promise.allSettled([
    client(a).push(pw, s),
    client(b).push(pw, s),
  ]);
  assert.equal(result.filter((r) => r.status === "fulfilled").length, 1);
  assert.deepEqual(readdirSync(dir), ["1.cm"]);
  assert.equal(a.list("note")[0].body, "first");
  assert.equal(b.list("note")[0].body, "second");
});
