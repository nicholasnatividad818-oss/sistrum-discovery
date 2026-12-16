"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main>
      <h2>Discovery couldn’t load</h2>
      <button className="action" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
