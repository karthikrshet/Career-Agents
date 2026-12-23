"use client";

/** Shown when even the layout fails, so it uses no shared code or styles. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", maxWidth: "28rem", margin: "20vh auto", padding: "0 1rem", lineHeight: 1.5 }}>
        <h1>Career Agents could not start</h1>
        <p>Your saved data is still in this browser.</p>
        <button type="button" onClick={reset} style={{ font: "inherit", padding: "0.6rem 1rem" }}>Try again</button>
      </body>
    </html>
  );
}
