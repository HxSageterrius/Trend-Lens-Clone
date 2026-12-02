"use client";

import { useEffect, useState } from "react";

import { useTrendLens } from "@/components/TrendLensContext";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";

export default function AssistantPage() {
  const {
    domain,
    clusters,
    items,
    trends,
    selectedClusterId,
    forecast,
    apiError,
    buildHref,
  } = useTrendLens();
  const [initialPrompt, setInitialPrompt] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("prompt");
    if (p) setInitialPrompt(p);
  }, []);

  return (
    <AssistantPanel
      domain={domain}
      clusters={clusters}
      items={items}
      dbscanNoiseCount={trends?.dbscan_noise_count ?? 0}
      selectedClusterId={selectedClusterId}
      forecast={forecast}
      apiError={apiError}
      buildHref={buildHref}
      initialPrompt={initialPrompt}
    />
  );
}
