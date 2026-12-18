import { meta } from "../../lib/links";
import { Intro, Figure, End } from "../../components/common";
import { Lab } from "../../components/demo";
import Link from "next/link";
export const metadata = meta(
  "Features",
  "features",
  "See how the terminal tutor, studios, diagnostics, spoken lessons and study plan fit together.",
);
const tour = [
  [
    "lesson",
    "Start with a question",
    "Try Quick Learn for a single idea. Ask how lift changes with airspeed, then request a slower explanation. Optional research retrieves passages through configured SearXNG. Check the sources before relying on a claim.",
    "quick-learn",
  ],
  [
    "curriculum",
    "Find the missing steps",
    "Deep Mastery builds a path around your starting point. Inspect prerequisites in Knowledge Explorer, take a diagnostic and return to weak concepts.",
    "deep-mastery",
  ],
  [
    "sampling",
    "Practice before the clock starts",
    "Mix formats, flag questions and review mistakes. Some calculations are recomputed locally. AI rubric grades are provisional. Flashcards return on an FSRS schedule.",
    "assessments",
  ],
  [
    "math",
    "Work it out locally",
    "Compare a graph with its equation. Add the optional browser runtime for symbolic calculations with SymPy.",
    "math",
  ],
  [
    "python",
    "Write your first algorithm",
    "Edit a Python exercise and run its tests in a restricted browser environment. This optional source setup limits syntax and packages.",
    "programming",
  ],
  [
    "lab",
    "Run a small experiment",
    "Adjust the launch angle in this local demo. At 20 m/s, which two angles give the same range? Assume a level surface and no air resistance.",
    "simulations",
  ],
  [
    "live-tutor",
    "Hear an explanation",
    "Optional Qwen and Kokoro speech runs locally. Review the transcript before sending it to your provider. Physical microphone capture remains unverified.",
    "live-tutor",
  ],
  [
    "school",
    "Start from a deadline",
    "Preview fictional coursework or import a calendar. Read-only Canvas needs institution-approved provisioning. Live access remains unverified.",
    "canvas",
  ],
  [
    "planner",
    "Make room for review",
    "Turn estimates into a seven-day plan. See conflicts when available time runs out. Study records stay local by default. Transfer encrypted snapshots manually through your own server without automatic merging.",
    "planner",
  ],
];
export default function Page() {
  return (
    <div className="shell">
      <Intro label="Field guide / 09 stops" title="Inside the workspace">
        Follow an idea from a first explanation to a working experiment and a
        scheduled review.
      </Intro>
      {tour.map(([id, title, p, url], i) => (
        <section className="pair" key={id}>
          <div>
            <small>
              0{i + 1} / {url.replaceAll("-", " ")}
            </small>
            <h2>{title}</h2>
            <p>{p}</p>
            <Link href={"/docs/" + url}>Read the guide →</Link>
          </div>
          {id === "lab" ? <Lab /> : <Figure id={id} />}
        </section>
      ))}
      <End />
    </div>
  );
}
