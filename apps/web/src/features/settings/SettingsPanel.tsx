"use client";

import { appConfig } from "@/lib/config";
import type { DomainId, HealthResponse } from "@/types/api";

interface SettingsPanelProps {
  domain: DomainId;
  onChangeDomain: (domain: DomainId) => void;
  health: HealthResponse | null;
}

export function SettingsPanel({
  domain,
  onChangeDomain,
  health,
}: SettingsPanelProps) {
  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-semibold text-neutral-900">
          Platform Settings
        </h2>
        <p className="mt-0.5 text-xs text-neutral-500">
          Environment configuration, active domain preference, and backend
          connectivity.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
            <p className="text-xs font-medium text-neutral-500">
              API Base URL
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-neutral-900">
              {appConfig.apiBaseUrl}
            </p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
            <p className="text-xs font-medium text-neutral-500">
              Backend &amp; PostgreSQL Status
            </p>
            <p className="mt-1 text-xs font-semibold text-neutral-900">
              {health
                ? `${health.status.toUpperCase()} (${health.mode}) · DB: ${health.database}`
                : "Offline — Start FastAPI on :8000"}
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-neutral-100 pt-4">
          <p className="text-xs font-semibold text-neutral-800">
            Default Active Domain
          </p>
          <div className="mt-2 flex gap-2">
            {(["fashion", "cars"] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeDomain(id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  domain === id
                    ? "bg-neutral-900 text-white"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                {id === "fashion" ? "Fashion" : "Cars"}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
