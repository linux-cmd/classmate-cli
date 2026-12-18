import Link from "next/link";
export default function Missing() {
  return (
    <div className="shell end">
      <small>404</small>
      <h1>Page missing</h1>
      <p>
        <Link href="/">Return to ClassMate CLI</Link> or{" "}
        <Link href="/docs">search the guides</Link>.
      </p>
    </div>
  );
}
