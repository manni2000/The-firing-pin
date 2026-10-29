"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="not-found">
      <h1>Something interrupted the session.</h1>
      <p>Please try loading the page again.</p>
      <button
        className="btn btn-primary"
        onClick={reset}
        style={{ marginTop: 25 }}
      >
        Try again
      </button>
    </div>
  );
}
