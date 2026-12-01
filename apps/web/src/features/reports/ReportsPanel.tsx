"use client";

import { useState } from "react";

import { SAMPLE_CATALOG } from "@/lib/sampleCatalog";
import type { DomainId, ForecastPoint, VisualCluster, VisualItem } from "@/types/api";

interface ReportsPanelProps {
  domain: DomainId;
  clusters: VisualCluster[];
  outliers: VisualItem[];
  forecastPoints: ForecastPoint[];
}

type ReportTab = "overview" | "clusters" | "forecasts";

export function ReportsPanel({
  domain,
  clusters,
  outliers,
  forecastPoints,
}: ReportsPanelProps) {
  const [tab, setTab] = useState<ReportTab>("overview");
  const domainLabel =
    domain === "fashion" ? "Fashion & Clothing" : "Automobiles";

  function triggerDownload(filename: string, content: string, mime: string) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleExportJson() {
    triggerDownload(
      `trendlens-${domain}-report.json`,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          domain,
          clusters,
          outliers,
          forecastPoints,
        },
        null,
        2
      ),
      "application/json"
    );
  }

  function handleExportCsv() {
    const header = "cluster_id,cluster_index,label,item_count\n";
    const rows = clusters
      .map((c) => `${c.id},${c.cluster_index},"${c.label.replace(/"/g, '""')}",${c.item_count}`)
      .join("\n");
    triggerDownload(`trendlens-${domain}-clusters.csv`, header + rows, "text/csv;charset=utf-8");
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-neutral-950">
              Reports &amp; Insights
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Explore detailed analysis and export structured reports.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              Print / Save PDF
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-4 border-b border-neutral-200">
          {(
            [
              ["overview", "Overview"],
              ["clusters", "Cluster Reports"],
              ["forecasts", "Forecast Reports"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
                tab === id
                  ? "border-neutral-900 text-neutral-950"
                  : "border-transparent text-neutral-500 hover:text-neutral-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="mt-5 grid gap-5 lg:grid-cols-12">
            <div className="flex flex-col gap-4 rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-4 sm:flex-row sm:items-center lg:col-span-8">
              <div className="grid w-full max-w-[160px] shrink-0 grid-cols-2 gap-1.5 overflow-hidden rounded-xl">
                {SAMPLE_CATALOG.slice(0, 4).map((item) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={item.id}
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-16 w-full object-cover"
                  />
                ))}
              </div>
              <div>
                <h3 className="text-base font-bold text-neutral-900">
                  {domainLabel} Trend Report
                </h3>
                <p className="mt-1 text-xs text-neutral-600">
                  Comprehensive analysis of {domain} visual clusters, DBSCAN
                  outliers, and Prophet time-series forecasts.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-neutral-200/80 bg-white p-4 lg:col-span-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                Key Insights
              </h4>
              <ul className="mt-3 space-y-2.5 text-xs">
                <li className="flex items-center justify-between">
                  <span className="text-neutral-600">Active Clusters</span>
                  <span className="font-bold text-neutral-900">
                    {clusters.length}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-neutral-600">DBSCAN Outliers</span>
                  <span className="font-bold text-amber-700">
                    {outliers.length}
                  </span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-neutral-600">Forecast Horizon</span>
                  <span className="font-bold text-neutral-900">
                    {forecastPoints.filter((p) => p.is_forecast).length} periods
                  </span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {tab === "clusters" && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 text-neutral-500">
                <tr>
                  <th className="py-2 pr-4">Cluster</th>
                  <th className="py-2 pr-4">Label</th>
                  <th className="py-2">Items</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {clusters.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 pr-4 font-medium">#{c.cluster_index}</td>
                    <td className="py-2 pr-4">{c.label}</td>
                    <td className="py-2">{c.item_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "forecasts" && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 text-neutral-500">
                <tr>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">yhat</th>
                  <th className="py-2 pr-4">Lower</th>
                  <th className="py-2 pr-4">Upper</th>
                  <th className="py-2">Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {forecastPoints.map((pt) => (
                  <tr key={pt.ds}>
                    <td className="py-2 pr-4">{pt.ds}</td>
                    <td className="py-2 pr-4 font-medium">{pt.yhat.toFixed(2)}</td>
                    <td className="py-2 pr-4">{pt.yhat_lower.toFixed(2)}</td>
                    <td className="py-2 pr-4">{pt.yhat_upper.toFixed(2)}</td>
                    <td className="py-2">
                      {pt.is_forecast ? "Forecast" : "Historical"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
