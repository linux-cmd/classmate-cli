"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { Sun, Moon, Menu, X, ArrowUpRight, Download } from "lucide-react";
import { usePathname } from "next/navigation";
import { repo } from "../lib/links";
export function Brand() {
  return (
    <Link className="brand" href="/">
      <svg width="31" height="34" aria-hidden viewBox="6 5.5 33.5 37">
        <polygon points="9.5,24.5 33.5,24.5 31,37.5 7,37.5" fill="#F5E447" />
        <path
          d="M35.6 13.2A14.6 14.6 0 1 0 35.6 34.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
      </svg>
      ClassMate <span>CLI</span>
    </Link>
  );
}
export function Nav() {
  const [open, set] = useState(false),
    path = usePathname();
  useEffect(() => set(false), [path]);
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") set(false);
      }}
    >
      <div className="bar shell">
        <Brand />
        <nav className={open ? "open" : ""} onClick={() => set(false)}>
          {Object.entries({
            features: "Features",
            docs: "Docs",
            changelog: "Releases",
            community: "Community",
            about: "About",
          }).map(([k, v]) => (
            <Link
              key={k}
              aria-current={path.split("/")[1] === k ? "page" : undefined}
              href={"/" + k}
            >
              {v}
            </Link>
          ))}
          <a href={repo}>
            GitHub <ArrowUpRight size={14} />
          </a>
        </nav>
        <button
          className="theme"
          aria-label="Toggle theme"
          onClick={() => {
            const el = document.documentElement;
            el.dataset.theme = el.dataset.theme === "dark" ? "light" : "dark";
            try {
              localStorage.theme = el.dataset.theme;
            } catch {}
          }}
        >
          <Moon size={18} />
          <Sun size={18} />
        </button>
        <Link href="/download" className="btn small">
          <Download size={16} />
          Download
        </Link>
        <button
          aria-label="Menu"
          aria-expanded={open}
          className="menu"
          onClick={() => set(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
