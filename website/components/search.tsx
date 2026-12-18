"use client";
import { useState } from "react";
import Link from "next/link";
export function Search({ index, slug }: { index: string[][]; slug: string }) {
  const [value, set] = useState(""),
    results = index.filter((row) =>
      row.join(" ").toLowerCase().includes(value.trim().toLowerCase()),
    );
  return (
    <aside>
      <input
        aria-label="Search guides"
        type="search"
        placeholder="Search guides…"
        value={value}
        onChange={(e) => set(e.target.value)}
      />
      {results.map(([id, title]) => (
        <Link
          aria-current={id === slug ? "page" : undefined}
          key={id}
          href={"/docs/" + id}
        >
          {title}
        </Link>
      ))}
      {!results.length && <p>No matching guides</p>}
    </aside>
  );
}
