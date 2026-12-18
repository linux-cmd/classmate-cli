import { milestones } from "../../content/milestones";
import { Intro } from "../../components/common";
import { meta } from "../../lib/links";
import { published } from "../../lib/releases";
import Link from "next/link";
export const metadata = meta(
  "Roadmap",
  "roadmap",
  "Explore released milestones, preview work and future planning targets.",
);
export const revalidate = 1800;
export default async function Page() {
  const { releases } = await published();
  return (
    <div className="shell">
      <Intro label="Project / Roadmap" title="The path ahead">
        Plans can change. Future milestones carry no guaranteed dates or feature
        commitments.
      </Intro>
      <div className="read">
        {milestones.map(([v, name, status, body]) => (
          <article key={v}>
            <small>
              {v} / {status}
            </small>
            <h2>{name}</h2>
            <p>{body}</p>
            {releases
              .filter((r) => r.tag.split("-")[0] === v)
              .map((r) => (
                <p key={r.tag}>
                  <Link href={"/changelog/" + r.tag}>{r.tag} →</Link>
                </p>
              ))}
          </article>
        ))}
      </div>
    </div>
  );
}
