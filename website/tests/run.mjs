import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import fs from "node:fs";
export async function run(test) {
  const url = process.env.SITE || "http://127.0.0.1:3398";
  const server =
    !process.env.SITE &&
    spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "-H",
        "127.0.0.1",
        "-p",
        "3398",
      ],
      { stdio: "inherit" },
    );
  let browser;
  try {
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(url)).ok) break;
      } catch {}
      await new Promise((r) => setTimeout(r, 250));
    }
    browser = await chromium.launch({ channel: "chrome" });
    const page = await (
      await browser.newContext({
        baseURL: url,
        viewport: { width: 1440, height: 1000 },
        colorScheme: "light",
        reducedMotion: "reduce",
      })
    ).newPage();
    fs.mkdirSync("test-results", { recursive: true });
    await test(page, url, browser);
  } finally {
    await browser?.close();
    if (server) server.kill();
  }
}
