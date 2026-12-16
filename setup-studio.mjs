import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const version = "314.0.8";
execFileSync(
  process.execPath,
  [
    process.env.npm_execpath,
    "install",
    "--prefix",
    ".runtime",
    "--ignore-scripts",
    "--no-save",
    "pyodide@" + version,
  ],
  { stdio: "inherit" },
);
const root = ".runtime/node_modules/pyodide/";
const lock = JSON.parse(readFileSync(root + "pyodide-lock.json", "utf8"));
for (const name of ["mpmath", "sympy"]) {
  const { file_name, sha256 } = lock.packages[name];
  const response = await fetch(
    "https://cdn.jsdelivr.net/pyodide/v" + version + "/full/" + file_name,
    { signal: AbortSignal.timeout(90000) },
  );
  if (!response.ok) throw Error("Download failed: " + name);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== sha256)
    throw Error("Checksum mismatch: " + name);
  writeFileSync(root + file_name, bytes);
  console.log("Verified " + file_name);
}
