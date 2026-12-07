"use client";

export default function FeatureGuidePage() {
  const cards = [
    {
      title: "CLIP ViT-B/32 & ResNet-50 Embeddings",
      desc: "Extracts L2-normalized 512-dim CLIP ViT-B/32 and 2048-dim ResNet-50 baseline vectors in batches of 32 on CPU.",
    },
    {
      title: "K-Means Visual Clustering",
      desc: "Selects optimal cluster count k across [4, 10] using cosine silhouette maximization and records centroid exemplars.",
    },
    {
      title: "DBSCAN Outlier Audit",
      desc: "Searches epsilon across [0.15 .. 0.50] with min_samples=3 to flag -1 emerging noise items without overwriting K-Means.",
    },
    {
      title: "Prophet Trend Forecasting",
      desc: "Fits cluster share series with 80% uncertainty intervals over 36 months (2026–2028) and evaluates 6-month holdout MAPE and WAPE.",
    },
    {
      title: "Honest Visual Similarity",
      desc: "Validates <= 5 MB PNG/JPG/WebP uploads and returns the top-3 closest visual clusters via live CLIP cosine dot product.",
    },
    {
      title: "PostgreSQL Persistence",
      desc: "All images, clusters, image_clusters, yearly trends, and forecasts are migrated with Alembic and read directly from Postgres.",
    },
  ];

  return (
    <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
      <h1 className="font-serif text-2xl font-bold text-neutral-950">
        Feature Guide (SRS v1.3)
      </h1>
      <p className="mt-1 text-xs text-neutral-500">
        Architecture and algorithms powering TrendLens 2.0 across Fashion and
        Cars.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <div
            key={card.title}
            className="rounded-2xl border border-neutral-200/80 bg-neutral-50/60 p-4"
          >
            <h2 className="text-sm font-semibold text-neutral-900">
              {card.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-600">
              {card.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
