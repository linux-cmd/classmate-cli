import { run } from "./run.mjs";
import sharp from "sharp";
await run(async (p) => {
  await p.goto("/");
  await p.evaluate(() => document.fonts.ready);
  await sharp(await p.screenshot())
    .resize(900)
    .png()
    .toFile("test-results/look.png");
});
