interface MarketDetailPageProps {
  params: Promise<{
    marketId: string;
  }>;
}

export default async function MarketDetailPage({ params }: MarketDetailPageProps) {
  const { marketId } = await params;

  return (
    <main className="stack">
      <section className="surface stack">
        <span className="pill">Market Detail</span>
        <h1>{marketId}</h1>
        <p className="muted">
          This thin route shell will later load a market detail read model and render feature
          components for review workflow.
        </p>
      </section>
    </main>
  );
}
