import { Intro, End } from "../../components/common";
import { meta } from "../../lib/links";
import { MD } from "../../components/markdown";
export const metadata = meta(
  "About Abhijay Panwar and ClassMate CLI",
  "about",
  "ClassMate CLI brings the ClassMate study workspace to people who think, calculate and build in a terminal.",
);
export default function Page() {
  return (
    <div className="shell">
      <Intro label="ClassMate / about" title="Created by Abhijay Panwar">
        ClassMate CLI brings the ClassMate study workspace to people who think,
        calculate and build in a terminal.
      </Intro>
      <div className="read">
        <MD
          tag="main"
          text={
            "## From a question to a habit\n\nA single answer can help you finish a problem today. Remembering the method next week takes practice. Abhijay Panwar created ClassMate CLI to connect those two moments. A question can grow into a course, a local experiment and a review scheduled around school.\n\n## The ClassMate family\n\n[ClassMate Web](https://www.classmateai.app/) helps students organize their work in a browser. The CLI has its own local study history. It can bring a tutor into the same terminal where you work through an equation or test a small program.\n\n## Designed for ownership\n\nChoose where to send questions, keep notes on your device and back up your records. The project aims to make more subjects approachable while keeping those choices visible.\n\n[Meet Abhijay Panwar on GitHub](https://github.com/linux-cmd) · [Explore the roadmap](/roadmap)\n\n## Built in the open\n\nThe project benefits from the work behind Ink, TS-FSRS, SymPy, Pyodide, the official ChatGPT DevKit and many other projects. Read the [third-party notices](https://github.com/linux-cmd/classmate-cli/blob/main/THIRD_PARTY_NOTICES.md) and [meet the contributors](https://github.com/linux-cmd/classmate-cli/graphs/contributors)."
          }
        />
      </div>
      <End />
    </div>
  );
}
