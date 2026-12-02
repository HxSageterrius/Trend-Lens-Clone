"use client";

import { useTrendLens } from "@/components/TrendLensContext";
import { ExplorePanel } from "@/features/explore/ExplorePanel";

export default function ExplorePage() {
  const {
    domain,
    trends,
    clusters,
    items,
    loadingData,
    apiError,
    buildHref,
    setDrawerItem,
  } = useTrendLens();

  return (
    <ExplorePanel
      domain={domain}
      provenanceNote={trends?.provenance_note ?? ""}
      items={items}
      clusters={clusters}
      dbscanNoiseCount={trends?.dbscan_noise_count ?? 0}
      loading={loadingData}
      error={apiError}
      buildHref={buildHref}
      onSelectItem={setDrawerItem}
    />
  );
}
