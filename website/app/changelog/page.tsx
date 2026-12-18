import { published } from "../../lib/releases";
import { meta } from "../../lib/links";
import { Intro } from "../../components/common";
import Link from "next/link";
export const metadata = meta(
  "Changelog",
  "changelog",
  "Browse every published ClassMate CLI release, compare changes and find tagged setup guides.",
);
export const revalidate = 1800;
export default async function Page() {
  const { releases } = await published();
  return (
    <div className="shell">
      <Intro label="Release notebook" title="What changed">
        Follow each release from the original study workspace to the latest
        preview. <Link href="/roadmap">See the roadmap →</Link>
      </Intro>
      {releases.map((r) => (
        <section className="pair" key={r.tag}>
          <div>
            <small>
              {r.date.slice(0, 10)} · {r.preview ? "Preview" : "Stable"}
            </small>
            <h2>{r.title.split("·").at(-1)}</h2>
          </div>
          <div>
            <p>
              {r.notes.split("\n")[0].slice(0, 215)}
              {r.notes.split("\n")[0].length > 215 ? "…" : ""}
            </p>
            <Link href={"/changelog/" + r.tag}>Read {r.tag} →</Link>
          </div>
        </section>
      ))}
    </div>
  );
}
