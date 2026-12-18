"use client";
import { useState, useRef } from "react";
import { Maximize2, Terminal, X } from "lucide-react";
import { scenes } from "../content/scenes";
import Link from "next/link";
const examples = [
  [
    "getting-started",
    "Choose a screen above to explore a sample study session.",
  ],
  [
    "quick-learn",
    "Ask why a tangent line approximates a curve near a point. Follow up with a counterexample far from that point.",
  ],
  [
    "deep-mastery",
    "Plan a statistics course starting with distributions. Check what you know about spread before moving on to inference.",
  ],
  [
    "assessments",
    "For independent observations with the same finite variance, what happens to the standard error of the mean when sample size quadruples?",
  ],
  [
    "math",
    "Factor x² − 5x + 6. Check that both x = 2 and x = 3 make the original polynomial zero.",
  ],
  [
    "programming",
    "Predict the mean of [2, 4, 9]. Write a function using sum and len, then compare its output with 5.",
  ],
  [
    "simulations",
    "Try 30° and 60° in the demo below. Notice how two different peak heights can give the same range.",
  ],
  [
    "live-tutor",
    "Ask for a short explanation of conservation of momentum. Then ask how it changes if a force acts from outside the system.",
  ],
  [
    "canvas",
    "Choose Preview fictional coursework to explore a sample assignment without connecting an account.",
  ],
  [
    "planner",
    "Plan 90 minutes of mechanics review in three half-hour sessions. Reduce your availability and inspect the conflict.",
  ],
];
export function Demo() {
  const [index, set] = useState(0),
    dialog = useRef<HTMLDialogElement>(null);
  const [answer, respond] = useState("");
  const [slug, example] = examples[index];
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
      <div className="tryout">
        <div>
          <small>Study prompt / {title}</small>
          <p>{example}</p>
          {key === "sampling" && (
            <>
              <div className="tabs">
                {["Doubles", "Stays the same", "Halves"].map((x) => (
                  <button
                    key={x}
                    aria-pressed={answer === x}
                    onClick={() => respond(x)}
                  >
                    {x}
                  </button>
                ))}
              </div>
              <p role="status">
                {answer &&
                  (answer === "Halves"
                    ? "Correct. The standard error σ/√n halves because √(4n) = 2√n."
                    : "Try again. The standard error of the mean is σ/√n. What happens to the denominator?")}
              </p>
            </>
          )}
        </div>
        <Link href={"/docs/" + slug}>Read the guide →</Link>
      </div>
      <dialog aria-label={title + " screenshot"} ref={dialog}>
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
