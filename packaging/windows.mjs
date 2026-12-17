import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { version } from "../dist/releases.js";
assert.equal(process.platform, "win32");
assert.equal(process.arch, "x64");
assert.equal(process.version, "v26.13.1", "Use the reviewed Node distribution");
assert.match(version, /^\d+\.\d+\.\d+(-preview\.\d+)?$/);
const hash = (b) => createHash("sha256").update(b).digest("hex");
const cache = resolve(".classmate/package");
mkdirSync(cache, { recursive: true });
const stage = mkdtempSync(join(cache, "build-"));
const out = resolve("release");
mkdirSync(out, { recursive: true });
const file = "ClassMate-" + version + "-win-x64.exe";
const put = (from, to = from) =>
  cpSync(from, join(stage, to), {
    recursive: true,
    filter: (x) => !x.endsWith(".map") && !x.endsWith(".pyc"),
  });
for (const [name, url, expected] of [
  [
    "NODE-LICENSE",
    "nodejs/node/v26.13.1/LICENSE",
    "8e603aa87c70d36e497004f0dec63111511cb61b7d65ace12e10ea791599286c",
  ],
  [
    "YOGA-LICENSE",
    "facebook/yoga/v3.2.1/LICENSE",
    "52412d7bc7ce4157ea628bbaacb8829e0a9cb3c58f57f99176126bc8cf2bfc85",
  ],
]) {
  const local = join(cache, name);
  if (!existsSync(local)) {
    const response = await fetch("https://raw.githubusercontent.com/" + url, {
      redirect: "error",
    });
    assert.ok(response.ok);
    writeFileSync(local, Buffer.from(await response.arrayBuffer()));
  }
  assert.equal(hash(readFileSync(local)), expected);
  put(local, name);
}
for (const name of [
  "package.json",
  "package-lock.json",
  "LICENSE",
  "THIRD_PARTY_NOTICES.md",
  "README.md",
  ".sdk/LICENSE",
  ".sdk/THIRD_PARTY_NOTICES.md",
  ".sdk/packages/local/dist",
  ".sdk/packages/local/package.json",
  "voice/assets.py",
  "voice/manage.mjs",
  "voice/worker.py",
  "voice/playback.py",
  "voice/output.py",
  "voice/doctor.py",
])
  put(name);
for (const name of readdirSync("src").filter((n) => /\.tsx?$/.test(n)))
  put("dist/" + name.replace(/\.tsx?$/, ".js"));
for (const f of ["client.js", "worker.js"]) put("dist/web/" + f);
copyFileSync(process.execPath, join(stage, "node.exe"));
execFileSync(
  process.execPath,
  [
    process.env.npm_execpath,
    "ci",
    "--omit=dev",
    "--ignore-scripts",
    "--no-fund",
    "--no-audit",
  ],
  { cwd: stage, stdio: "inherit" },
);
const packages = JSON.parse(readFileSync("package-lock.json")).packages;
const licenses = [];
for (const [name, meta] of Object.entries(packages)) {
  if (!name || !existsSync(join(stage, name))) continue;
  assert.ok(
    [
      "MIT",
      "ISC",
      "BSD-3-Clause",
      "BSD-2-Clause",
      "BlueOak-1.0.0",
      "MPL-2.0",
      "Apache-2.0",
      "(MIT OR CC0-1.0)",
    ].includes(meta.license),
    name,
  );
  licenses.push([name, meta.version, meta.license].join(" "));
}
writeFileSync(
  join(stage, "NOTICES.txt"),
  "See individual licenses in node_modules, YOGA-LICENSE, NODE-LICENSE and .sdk. Source of unchanged MPL-2.0 ical.js 2.2.1: https://github.com/kewisch/ical.js/tree/v2.2.1\n" +
    licenses.join("\n"),
);
const result = execFileSync(
  join(stage, "node.exe"),
  ["dist/main.js", "/plan"],
  {
    cwd: stage,
    env: {
      ...process.env,
      CLASSMATE_HOME: mkdtempSync(join(cache, "smoke-")),
      PATH: process.env.SystemRoot + "\\System32",
    },
  },
);
assert.match(result.toString(), /Today/);
execFileSync(
  "makensis",
  [
    "/V2",
    "/DVERSION=" + version,
    "/DSTAGE=" + stage,
    "/DTARGET=" + join(out, file),
    "packaging/classmate.nsi",
  ],
  { stdio: "inherit" },
);
const checksum = hash(readFileSync(join(out, file))) + "  " + file + "\n";
writeFileSync(join(out, file + ".sha256"), checksum);
console.log(checksum);
