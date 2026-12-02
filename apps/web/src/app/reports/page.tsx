"use client";

import { useTrendLens } from "@/components/TrendLensContext";
import { ReportsPanel } from "@/features/reports/ReportsPanel";

export default function ReportsPage() {
  const { domain, clusters, items, trends, forecast, buildHref } =
    useTrendLens();

  return (
    <ReportsPanel
      domain={domain}
      clusters={clusters}
      items={items}
      dbscanNoiseCount={trends?.dbscan_noise_count ?? 0}
      provenanceNote={trends?.provenance_note ?? ""}
      forecast={forecast}
      buildHref={buildHref}
    />
  );
}
