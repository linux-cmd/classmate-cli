import test from "node:test";
import assert from "node:assert/strict";
import { parse, safe, repo } from "../lib/data.mjs";
import fs from "node:fs";
const cache = JSON.parse(fs.readFileSync("content/published.json"));
const name = "ClassMate-0.5.0-win-x64.exe",
  url = repo + "/releases/download/v0.5.0/" + name;
const stable = {
  tag_name: "v0.5.0",
  draft: false,
  published_at: "2027-01-01T00:00:00Z",
  prerelease: false,
  assets: [
    {
      state: "uploaded",
      name,
      size: 500,
      digest: "sha256:" + "a".repeat(64),
      browser_download_url: url,
    },
  ],
};
test("new preview and stable channels", () => {
  const rows = parse([
    stable,
    {
      ...stable,
      tag_name: "v0.5.1-preview.1",
      prerelease: true,
      published_at: "2027-01-02T00:00:00Z",
    },
    { ...stable, draft: true },
  ]);
  assert.equal(rows.length, 2);
  assert.ok(rows[0].preview);
  assert.equal(rows[0].files.length, 0);
  assert.equal(rows.find((r) => !r.preview).files[0].url, url);
});
test("reject unexpected asset destinations and tag paths", () => {
  for (const fake of [
    "http://localhost/",
    url + "?x",
    url.replace("github.com", "github.com.example"),
  ])
    assert.deepEqual(
      parse([
        {
          ...stable,
          assets: [{ ...stable.assets[0], browser_download_url: fake }],
        },
      ])[0].files,
      [],
    );
  assert.throws(() => parse([{ ...stable, tag_name: "v0.5.0/../../" }]));
});
test("offline preserves validated fallback", async () => {
  assert.equal(
    await safe(cache, async () => {
      throw Error();
    }),
    cache,
  );
  assert.ok(cache.manual.includes("ClassMate"));
  assert.ok(cache.changes.includes("Changelog"));
});
test("published windows artifact", () => {
  const f = cache.releases.find((r) => r.tag === "v0.4.0-preview.1").files[0];
  assert.equal(f.size, 60461489);
  assert.equal(
    f.sha,
    "42765bf372624a6e342bd99155622762f9b7f4aa364aa0ac9cc126b26d59abb7",
  );
});
