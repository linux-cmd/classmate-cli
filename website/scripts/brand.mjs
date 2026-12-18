import { run } from "../tests/run.mjs";
import sharp from "sharp";
import fs from "node:fs";
const out = "public/brand/";
await sharp("app/icon.svg")
  .resize(512)
  .toFile(out + "app.png");
await run(async (p) => {
  await p.setViewportSize({ width: 1440, height: 980 });
  await p.goto("/");
  const r = JSON.parse(fs.readFileSync("content/published.json")).releases[0];
  const fragment = await p
    .locator(".brand")
    .first()
    .evaluate((n) => n.outerHTML);
  for (const theme of ["dark", "light"]) {
    await p.evaluate(
      ({ theme, fragment }) => {
        document.documentElement.dataset.theme = theme;
        document.body.innerHTML =
          '<div id="mark" style="width:max-content;padding:16px">' +
          fragment +
          "</div>";
      },
      { theme, fragment },
    );
    await p.evaluate(() => document.fonts.ready);
    for (const variant of ["wordmark", "compact"]) {
      if (variant === "compact")
        await p.evaluate(() => {
          const a = document.querySelector(".brand");
          for (const n of [...a.childNodes]) if (n.nodeType === 3) n.remove();
        });
      await p
        .locator("#mark")
        .screenshot({ path: out + variant + "-" + theme + ".png" });
    }
  }
  for (const release of [false, true]) {
    await p.setViewportSize({ width: 1200, height: 630 });
    await p.evaluate(
      ({ release, fragment, tag }) => {
        document.documentElement.dataset.theme = release ? "dark" : "light";
        document.body.innerHTML =
          '<div class="paper" style="padding:64px;height:630px">' +
          fragment +
          '<section class="hero" style="text-align:left;padding-top:30px"><h1>' +
          (release ? "Release notes" : "Learn anything.") +
          '<br/><em><span id="em"></span></em></h1><p>ClassMate CLI — created by Abhijay Panwar</p></section></div>';
        document.querySelector("#em").textContent = release
          ? tag
          : "Master everything.";
      },
      { release, fragment, tag: r.tag },
    );
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({
      path: out + (release ? "announcement" : "social") + ".png",
    });
  }
});
