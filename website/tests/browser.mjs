import { run } from "./run.mjs";
import assert from "node:assert/strict";
import sharp from "sharp";
import { AxeBuilder } from "@axe-core/playwright";
await run(async (p, url, browser) => {
  p.setDefaultTimeout(6000);
  const get = async (path) => {
    const r = await fetch(new URL(path, url));
    assert.ok(r.ok, path + " " + r.status);
    return r;
  };
  const paths = [
    ...(await (await get("/sitemap.xml")).text()).matchAll(
      /<loc>(.*?)<\/loc>/g,
    ),
  ].map((m) => new URL(m[1]).pathname);
  assert.ok(paths.length >= 40);
  const issues = [],
    links = new Set(),
    shots = [];
  p.on("pageerror", (err) => issues.push(err.message.slice(0, 100)));
  for (const path of paths) {
    const r = await p.goto(path, { waitUntil: "domcontentloaded" });
    assert.equal(r.status(), 200);
    assert.ok(await p.title());
    assert.ok(await p.locator("link[rel=canonical]").count(), path);
    assert.ok(
      (await p.locator("footer").innerText()).includes("Abhijay Panwar"),
    );
    for (const h of await p
      .locator("a")
      .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href"))))
      if (h?.startsWith("/")) links.add(h);
  }
  for (const path of links) if (!paths.includes(path)) await get(path);
  console.log(paths.length, "pages", links.size, "internal targets");
  for (const w of [1440, 390]) {
    await p.setViewportSize({ width: w, height: w === 390 ? 844 : 980 });
    for (const path of [
      "/",
      "/download",
      "/features",
      "/docs/math",
      "/changelog",
      "/roadmap",
      "/about",
      "/community",
      "/privacy",
      "/security",
      "/license",
      "/changelog/v0.4.0-preview.1",
    ]) {
      await p.goto(path);
      await p.evaluate(() => document.fonts.ready);
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      )
        issues.push("overflow " + path + " " + w);
      const buf = await p.screenshot({
        path:
          "test-results/" +
          (path.slice(1).replaceAll("/", "-") || "home") +
          w +
          ".png",
      });
      const width = w === 390 ? 144 : 300;
      shots.push({
        input: await sharp(buf).resize(width).png().toBuffer(),
        left: (shots.length % 4) * width,
        top: Math.floor((shots.length % 12) / 4) * (w === 390 ? 315 : 207),
      });
      if (
        w === 1440 &&
        ["/", "/docs/math", "/download", "/features"].includes(path)
      ) {
        const a = await new AxeBuilder({ page: p })
          .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
          .analyze();
        for (const v of a.violations)
          issues.push([path, v.id, v.nodes[0].target]);
      }
    }
    await sharp({
      create: {
        width: w === 390 ? 576 : 1200,
        height: w === 390 ? 945 : 621,
        channels: 3,
        background: "gray",
      },
    })
      .composite(shots.splice(0))
      .png()
      .toFile("test-results/grid" + w + ".png");
  }
  await p.goto("/");
  await p.keyboard.press("Tab");
  assert.equal(
    await p.evaluate(() => document.activeElement.textContent),
    "Skip to content",
  );
  await p.getByLabel("Menu", { exact: true }).click();
  await p.locator("nav").getByText("Features").click();
  await p.waitForURL("**/features");
  await p.getByLabel("Toggle theme").click();
  assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
  await p.goto("/");
  assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
  await p.screenshot({ path: "test-results/dark.png" });
  await p.getByRole("button", { name: "Exam prep" }).click();
  await p.getByRole("button", { name: "Halves" }).click();
  await p.getByText(/Correct. The standard error/).waitFor();
  await p.getByRole("button", { name: "Planner", exact: true }).click();
  assert.match(await p.locator(".shot img").getAttribute("src"), /planner/);
  await p.locator("input[type=range]").press("ArrowRight");
  assert.match(await p.locator("label").innerText(), /46/);
  await p.goto("/docs/introduction");
  await p.getByRole("searchbox").fill("flashcards");
  await p.locator("aside").getByText("Flashcards", { exact: true }).click();
  await p.waitForURL("**/flashcards");
  await p.goto("/download");
  await p.locator("select").last().selectOption("win-x64");
  assert.match(
    await p.locator(".panel a.btn").getAttribute("href"),
    /^https:\/\/github.com\/linux-cmd\/classmate-cli\/releases\/download\//,
  );
  await p.locator("select").last().selectOption("linux-x64");
  await p
    .locator("select")
    .first()
    .selectOption({
      index: (await p.locator("select").first().locator("option").count()) - 1,
    });
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.getByText("Copy", { exact: true }).first().click();
  await p.getByText("Copied").waitFor();
  assert.match(
    await p.evaluate(() => navigator.clipboard.readText()),
    /git clone/,
  );
  await p.goto("/community");
  assert.equal(await p.locator('a[href*="issues/new"]').count(), 5);
  assert.equal((await p.goto("/missing-route")).status(), 404);
  assert.deepEqual(issues, []);
  console.log("Browser checks passed");
});
