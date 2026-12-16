import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
const sha = "0a36fefeb913055c8c7a1a29b63d82b96b2e841a";
const git = (...args) => execFileSync("git", ["-C", ".sdk", ...args]);
if (!existsSync(".sdk")) {
  execFileSync("git", ["init", ".sdk"]);
  git(
    "fetch",
    "--depth=1",
    "https://github.com/openai/sign-in-with-chatgpt-devkit.git",
    sha,
  );
  git("checkout", "--detach", sha);
}
if (git("rev-parse", "HEAD").toString().trim() !== sha)
  throw Error("Unexpected SDK revision");
execFileSync(
  process.execPath,
  ["node_modules/typescript/bin/tsc", "-p", ".sdk/packages/local"],
  { stdio: "inherit" },
);
