"use client";

import { useTrendLens } from "@/components/TrendLensContext";
import { SettingsPanel } from "@/features/settings/SettingsPanel";

export default function SettingsPage() {
  const { domain, setDomain, health } = useTrendLens();

  return (
    <SettingsPanel
      domain={domain}
      onChangeDomain={setDomain}
      health={health}
    />
  );
}
