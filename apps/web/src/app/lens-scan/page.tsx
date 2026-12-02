"use client";

import { useTrendLens } from "@/components/TrendLensContext";
import { LensScanCard } from "@/features/lens-scan/LensScanCard";

export default function LensScanPage() {
  const { domain, items, buildHref } = useTrendLens();

  return (
    <LensScanCard
      domain={domain}
      mode="full"
      sampleItems={items.slice(0, 4)}
      buildHref={buildHref}
    />
  );
}
