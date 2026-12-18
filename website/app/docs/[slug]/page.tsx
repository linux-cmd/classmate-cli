import { guides, extract } from "../../../content/guides";
import { Search } from "../../../components/search";
import { Code } from "../../../components/controls";
import { MD } from "../../../components/markdown";
import { published } from "../../../lib/releases";
import { meta, repo } from "../../../lib/links";
import { notFound } from "next/navigation";
import Link from "next/link";
type Props = { params: Promise<{ slug: string }> };
export const revalidate = 1800;
export function generateStaticParams() {
  return guides.map(([slug]) => ({ slug }));
}
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const g = guides.find((g) => g[0] === slug);
  return g ? meta(g[1], "docs/" + slug, g[2]) : {};
}
export default async function Page({ params }: Props) {
  const { slug } = await params,
    i = guides.findIndex((g) => g[0] === slug);
  if (i < 0) notFound();
  const {
      manual,
      releases: [{ tag }],
    } = await published(),
    [, title, lead, heading, cmd, path] = guides[i],
    text = extract(manual, heading);
  const index = guides.map(([id, name, intro, h]) => [
    id,
    name,
    intro,
    extract(manual, h),
  ]);
  return (
    <div className="shell guide">
      <Search index={index} slug={slug} />
      <div className="reading">
        <small>
          <Link href="/docs">Guides</Link> /{" "}
          <Link href={"/changelog/" + tag}>{tag}</Link>
        </small>
        <h1 id="start">{title}</h1>
        <MD tag={tag} text={lead} />
        {cmd && <Code text={cmd} />}
        <h2 id="manual">{heading}</h2>
        <MD
          text={
            text || "See the tagged manual below for changes to this section."
          }
          tag={tag}
        />
        <p id="source">
          <a href={repo + "/blob/" + tag + "/" + (path || "README.md")}>
            Full tagged guide ↗
          </a>{" "}
          · <Link href="/download">Downloads</Link>
        </p>
        <div className="between">
          {[i - 1, i + 1].map(
            (k) =>
              guides[k] && (
                <Link key={k} href={"/docs/" + guides[k][0]}>
                  {k < i ? "← " : ""}
                  {guides[k][1]}
                  {k > i ? " →" : ""}
                </Link>
              ),
          )}
        </div>
      </div>
      <aside>
        <small>On this page</small>
        <a href="#start">{title}</a>
        <a href="#manual">{heading}</a>
        <a href="#source">Source</a>
      </aside>
    </div>
  );
}
