"use client";
import { useEffect, useState } from "react";
import type { Release } from "../lib/releases";
import Link from "next/link";
import { repo } from "../lib/links";
export function Code({ text }: { text: string }) {
  const [msg, set] = useState("Copy");
  return (
    <div className="code">
      <pre>
        <code>{text}</code>
      </pre>
      <button
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set("Copied");
          } catch {
            set("Select text");
          }
          setTimeout(() => set("Copy"), 2000);
        }}
      >
        {msg}
      </button>
    </div>
  );
}
const systems: Record<string, string> = {
  "win-x64": "Windows x64",
  "win-arm64": "Windows ARM64",
  "macos-x64": "macOS Intel",
  "macos-arm64": "macOS Apple Silicon",
  "linux-x64": "Linux x64",
  "linux-arm64": "Linux ARM64",
  source: "Source checkout",
};
export function Picker({ releases }: { releases: Release[] }) {
  const [index, select] = useState(0),
    [platform, choose] = useState(releases[0].files[0]?.platform || "source");
  useEffect(() => {
    const ua = navigator.userAgent;
    if (/Android|iPhone|iPad/.test(ua)) return;
    if (/Macintosh/.test(ua)) choose("macos-x64");
    else if (/Linux/.test(ua)) choose("linux-x64");
    else if (/Windows/.test(ua))
      choose(/arm64/i.test(ua) ? "win-arm64" : "win-x64");
  }, []);
  const r = releases[index],
    asset = r.files.find((f) => f.platform === platform);
  return (
    <section className="pair">
      <div>
        <small>
          {r.date.slice(0, 10)} · {r.preview ? "Preview" : "Stable"}
        </small>
        <h2>{r.tag}</h2>
        <p>
          Latest stable · {releases.find((v) => !v.preview)?.tag ?? "None"}
          <br />
          Latest preview · {releases.find((v) => v.preview)?.tag ?? "None"}
        </p>
        <label>
          Release
          <select value={index} onChange={(e) => select(+e.target.value)}>
            {releases.map((row, i) => (
              <option value={i} key={row.tag}>
                {row.tag} · {row.preview ? "Preview" : "Stable"}
                {i === 0 ? " · Latest" : ""}
              </option>
            ))}
          </select>
        </label>
        <label>
          Platform · confirm your processor
          <select value={platform} onChange={(e) => choose(e.target.value)}>
            {Object.entries(systems).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
                {k !== "source" && !r.files.some((f) => f.platform === k)
                  ? " · Source only"
                  : ""}
              </option>
            ))}
          </select>
        </label>
        <Link href={"/changelog/" + r.tag}>Release notes</Link> ·{" "}
        <a href={repo + "/blob/" + r.tag + "/README.md"}>
          Tagged instructions ↗
        </a>
      </div>
      <div aria-live="polite" className="panel">
        {asset ? (
          <>
            <h3>{systems[platform]}</h3>
            <p>
              {asset.name} · {(asset.size / 1048576).toFixed(2)} MiB
            </p>
            {platform.startsWith("win") && (
              <p>
                <strong>Treat this installer as unsigned.</strong> Keep Windows
                security checks enabled. Choose source if blocked.
              </p>
            )}
            <a className="btn" href={asset.url}>
              Download from GitHub ↓
            </a>
            <small>SHA-256</small>
            <Code text={asset.sha || "No digest supplied"} />
            {asset.sha && platform.startsWith("win") && (
              <>
                <p>
                  In PowerShell, compare the result with the digest above before
                  opening the file.
                </p>
                <Code
                  text={
                    "(Get-FileHash .\\" +
                    asset.name +
                    " -Algorithm SHA256).Hash"
                  }
                />
              </>
            )}
          </>
        ) : (
          <>
            <h3>Install from source</h3>
            <p>
              {platform !== "source"
                ? "No standalone build for this selection. "
                : ""}
              Check the tagged guide for prerequisites. The current preview uses
              Git, Node.js 26 and npm.
            </p>
            <Code
              text={
                "git clone --branch " +
                r.tag +
                " " +
                repo +
                ".git\ncd classmate-cli\nnpm run install:local\nclassmate"
              }
            />
          </>
        )}
        <p>
          Personal noncommercial use. Read the{" "}
          <Link href="/license">DevKit terms</Link> before installing.
        </p>
      </div>
    </section>
  );
}
