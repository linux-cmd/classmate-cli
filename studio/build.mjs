import { build } from "esbuild";
await build({
  entryPoints: ["studio/client.ts", "studio/worker.ts"],
  outdir: "dist/web",
  bundle: true,
  platform: "browser",
  format: "esm",
  target: "es2022",
  loader: { ".py": "text" },
});
