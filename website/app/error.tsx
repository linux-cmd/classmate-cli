"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="shell end">
      <h1>Page unavailable</h1>
      <button onClick={() => reset()}>Try again</button>
    </div>
  );
}
