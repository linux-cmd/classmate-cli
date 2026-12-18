import Link from "next/link";
import { ArrowRight, Download, ArrowUpRight } from "lucide-react";
import { meta, web, repo, founder } from "../lib/links";
import { published } from "../lib/releases";
import { Demo, Lab } from "../components/demo";
export const revalidate = 1800;
export const metadata = meta(
  "Learn anything. Master everything.",
  "",
  "ClassMate CLI — created by Abhijay Panwar. A local-first terminal tutor with a study planner, scientific labs and spaced review.",
);
function Sketch() {
  return (
    <div aria-hidden className="sketch">
      <svg viewBox="0 0 240 230">
        <g
          transform="translate(120 115) rotate(-29)"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <ellipse rx="106" ry="38" />
          <ellipse rx="106" ry="38" transform="rotate(61)" />
          <ellipse rx="106" ry="38" transform="rotate(120)" />
          <circle r="10" fill="#f5e447" />
          <circle cx="106" r="5" fill="currentColor" />
          <circle cx="-106" r="5" transform="rotate(61)" fill="currentColor" />
          <circle cy="38" r="4" transform="rotate(120)" fill="currentColor" />
        </g>
        <text x="154" y="211">
          E = hν
        </text>
      </svg>
      <svg viewBox="0 0 260 224">
        <g stroke="currentColor" fill="none" strokeWidth="1.6">
          <path d="M23 18L21 181L252 178M17 27l6-10 5 10M241 173l11 5-11 6M22 180L70 70l-10 8m10-8 1 13M57 180q0-21-22-29" />
          <path strokeDasharray="5 6" d="M22 180Q124 -67 230 178M123 57V180" />
          <circle cx="123" cy="57" r="8" fill="#f5e447" />
        </g>
        <text x="73" y="66">
          v₀
        </text>
        <text x="63" y="161">
          θ
        </text>
        <text x="151" y="211">
          R(θ)
        </text>
      </svg>
    </div>
  );
}
export default async function Home() {
  const [r] = (await published()).releases;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "ClassMate CLI",
            applicationCategory: "EducationalApplication",
            softwareVersion: r.tag,
            author: { "@type": "Person", name: "Abhijay Panwar", url: founder },
            codeRepository: repo,
          }),
        }}
      />
      <div className="paper">
        <section className="hero shell">
          <Sketch />
          <Link className="version" href={"/changelog/" + r.tag}>
            <i />
            {r.tag} · Release notes <ArrowRight size={15} />
          </Link>
          <h1>
            Learn anything.
            <br />
            <em>
              Master <span>everything.</span>
            </em>
          </h1>
          <p>
            A personal tutor, science lab and study planner in your terminal.{" "}
            <br />
            Built by <Link href="/about">Abhijay Panwar</Link> as part of{" "}
            <a href={web}>ClassMate</a>.
          </p>
          <div className="actions">
            <Link href="/download" className="btn">
              <Download size={18} />
              Download CLI
            </Link>
            <Link className="btn alt" href="/features">
              Explore features <ArrowRight size={17} />
            </Link>
          </div>
        </section>
        <Demo />
      </div>
      <div className="shell">
        <section className="pair">
          <div>
            <small>01 / Curiosity</small>
            <h2>Why does a ball fly farthest at 45°?</h2>
            <p>
              Start with a question. Ask the tutor to derive the range equation,
              then change the angle and test the prediction yourself.
            </p>
            <p>
              In this demo the ball leaves at 20 m/s and lands at the same
              height. Gravity is constant and air resistance is ignored.
            </p>
            <Link href="/docs/simulations">Open the simulation guide →</Link>
          </div>
          <Lab />
        </section>
        <section className="pair">
          <div>
            <small>02 / A learning path</small>
            <h2>Follow the question further.</h2>
            <p>
              One throw can lead to trigonometry, vectors and mechanics. Build a
              course around what you want to understand.
            </p>
            <Link href="/docs">Read the documentation →</Link>
          </div>
          <div>
            {[
              [
                "Understand",
                "Work through a lesson. Ask for another explanation or a slower derivation.",
              ],
              [
                "Practice",
                "Take a diagnostic and revisit the gaps it reveals.",
              ],
              [
                "Master",
                "Retrieve the idea again when a review comes due. Track evidence across lessons.",
              ],
            ].map(([k, v]) => (
              <article key={k}>
                <h3>{k}</h3>
                <p>{v}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="pair">
          <div>
            <small>03 / The ClassMate family</small>
            <h2>One idea, two workspaces.</h2>
          </div>
          <div>
            <p>
              <a href={web}>ClassMate Web ↗</a> organizes schoolwork, grades and
              study in your browser.
            </p>
            <p>
              <strong>ClassMate CLI</strong> keeps a separate learning record on
              your computer. Choose an eligible ChatGPT plan or a local Ollama
              model for tutoring.
            </p>
          </div>
        </section>
        <section className="end">
          <small>Created by Abhijay Panwar</small>
          <h2>Bring your next question.</h2>
          <div className="actions">
            <Link className="btn" href="/download">
              Get ClassMate CLI <Download size={18} />
            </Link>
            <a className="btn alt" href={repo}>
              View on GitHub <ArrowUpRight size={17} />
            </a>
          </div>
        </section>
      </div>
    </>
  );
}
