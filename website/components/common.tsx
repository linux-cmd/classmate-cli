import Link from "next/link";
import { scenes } from "../content/scenes";
export function Intro({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="intro">
      <small>{label}</small>
      <h1>{title}</h1>
      <p>{children}</p>
    </section>
  );
}
export function Figure({ id }: { id: string }) {
  const [key, title, caption, tag] = scenes.find((x) => x[0] === id)!;
  return (
    <figure className="figure">
      <a href={"/screens/" + key + ".png"}>
        <img loading="lazy" src={"/screens/" + key + ".png"} alt={caption} />
      </a>
      <figcaption>
        {title} · {tag}
      </figcaption>
    </figure>
  );
}
export function End() {
  return (
    <section className="end">
      <small>ClassMate CLI · Abhijay Panwar</small>
      <h2>Ready to study?</h2>
      <div className="actions">
        <Link className="btn" href="/download">
          Download ClassMate CLI
        </Link>
        <Link className="btn alt" href="/docs">
          Read the guides
        </Link>
      </div>
    </section>
  );
}
