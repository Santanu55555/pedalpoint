"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="wrap" style={{ paddingBlock: "96px", textAlign: "center" }}>
      <h1>Something went wrong</h1>
      <p style={{ margin: "12px 0 24px", opacity: 0.78 }}>
        We couldn’t load this view right now. Please try again.
      </p>
      <button type="button" className="btn lime" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
