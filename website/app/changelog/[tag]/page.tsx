import { published } from "../../../lib/releases";
import { meta, repo } from "../../../lib/links";
import { MD } from "../../../components/markdown";
import { Figure } from "../../../components/common";
import { scenes } from "../../../content/scenes";
import { notFound } from "next/navigation";
import Link from "next/link";
type Props = { params: Promise<{ tag: string }> };
export const revalidate = 1800;
export async function generateStaticParams() {
  return (await published()).releases.map(({ tag }) => ({ tag }));
}
export async function generateMetadata({ params }: Props) {
  const { tag } = await params;
  return meta(
    tag,
    "changelog/" + tag,
    "ClassMate CLI " +
      tag +
      " release notes, comparison and archived installation guide.",
  );
}
export default async function Page({ params }: Props) {
  const { tag } = await params,
    { releases, changes } = await published(),
    i = releases.findIndex((r) => r.tag === tag),
    r = releases[i];
  if (!r) notFound();
  const scene = scenes.find((s) => s[3] === tag);
  return (
    <div className="shell">
      <div className="read">
        <Link href="/changelog">← All releases</Link>
        <p>{r.title}</p>
        <h1>{tag}</h1>
        <p>
          {r.date.slice(0, 10)} · {r.preview ? "Preview" : "Stable"}
        </p>
        <MD text={r.notes} tag={tag} />
        {scene && <Figure id={scene[0]} />}
        <div className="between">
          <a href={repo + "/releases/tag/" + tag}>Official release ↗</a>
          <a href={repo + "/blob/" + tag + "/README.md"}>Archived README</a>
          {releases[i + 1] && (
            <a href={repo + "/compare/" + releases[i + 1].tag + "..." + tag}>
              Compare with previous
            </a>
          )}
        </div>
        {!i && (
          <details>
            <summary>Tagged changelog</summary>
            <MD text={changes} tag={tag} />
          </details>
        )}
      </div>
    </div>
  );
}
