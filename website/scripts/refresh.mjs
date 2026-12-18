import { refresh } from "../lib/data.mjs";
import fs from "node:fs";
const path = "content/published.json";
const data = await refresh(
  fs.existsSync(path) ? JSON.parse(fs.readFileSync(path)) : null,
);
fs.writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
console.log(data.releases.map((r) => [r.tag, r.files.length]));
