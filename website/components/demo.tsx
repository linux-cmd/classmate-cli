"use client";
import { useState, useRef } from "react";
import { Maximize2, Terminal, X } from "lucide-react";
import { scenes } from "../content/scenes";
export function Demo() {
  const [index, set] = useState(0),
    dialog = useRef<HTMLDialogElement>(null);
  const [key, title, caption, version] = scenes[index];
  const img = (
    <img src={"/screens/" + key + ".png"} alt={caption} fetchPriority="high" />
  );
  return (
    <section className="demo" aria-label="Screenshot demo">
      <div className="window">
        <div className="toolbar">
          <span>
            <i />
            <i />
            <i />
          </span>
          <span>
            <Terminal size={16} />
            classmate — {title}
          </span>
          <button
            onClick={() => dialog.current?.showModal()}
            aria-label="Enlarge screenshot"
          >
            <Maximize2 size={16} />
          </button>
        </div>
        <div className="shot">{img}</div>
      </div>
      <div className="caption" aria-live="polite">
        <b>Screen demo</b> {caption} · {version}
      </div>
      <div className="tabs">
        {scenes.map((s, i) => (
          <button key={s[0]} aria-pressed={i === index} onClick={() => set(i)}>
            {s[1]}
          </button>
        ))}
      </div>
      <dialog ref={dialog}>
        <button onClick={() => dialog.current?.close()}>
          <X />
          Close
        </button>
        {img}
      </dialog>
    </section>
  );
}
export function Lab() {
  const [angle, set] = useState(45),
    a = (angle * Math.PI) / 180,
    d = (400 * Math.sin(2 * a)) / 9.81,
    h = (200 * Math.sin(a) ** 2) / 9.81;
  return (
    <div className="lab">
      <svg
        viewBox="0 0 460 234"
        role="img"
        aria-label={"Launch range " + d.toFixed(1) + " metres"}
      >
        <path stroke="currentColor" d="M20 6V216H452" fill="none" />
        <path
          stroke="currentColor"
          strokeWidth="2.5"
          d={"M20 216 q" + d * 5 + " " + -h * 20 + " " + d * 10 + " 0"}
          fill="none"
        />
        <circle
          cx={20 + d * 5}
          cy={216 - h * 10}
          r="6"
          stroke="currentColor"
          fill="#f5e447"
        />
      </svg>
      <label>
        Launch angle · {angle}°
        <input
          type="range"
          min="5"
          max="85"
          value={angle}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <output>
        Range {d.toFixed(1)} m · Peak {h.toFixed(1)} m
      </output>
    </div>
  );
}
