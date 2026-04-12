import Link from "next/link";

export default function HomePage() {
  return (
    <main className="stack">
      <section className="surface stack">
        <span className="pill">Scaffold</span>
        <div className="stack">
          <h1>Polymarket Tail Event Screener</h1>
          <p className="muted">
            Next.js monolith scaffold with feature, shared, and server boundaries in place.
          </p>
        </div>
      </section>

      <section className="surface grid-two">
        <div className="stack">
          <h2>Routes</h2>
          <p className="muted">
            The dashboard, detail, and settings screens are thin route shells for later steps.
          </p>
        </div>
        <div className="stack">
          <Link href="/markets/demo-market">Open market detail shell</Link>
          <Link href="/settings">Open settings shell</Link>
          <Link href="/api/health">View API health shell</Link>
        </div>
      </section>
    </main>
  );
}
