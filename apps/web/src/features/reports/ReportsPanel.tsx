"use client";

import Link from "next/link";
import { useState } from "react";

import { resolveApiMediaUrl } from "@/lib/config";
import type {
  CatalogItem,
  ClusterTrend,
  DomainId,
  ForecastResponse,
} from "@/types/api";

interface ReportsPanelProps {
  domain: DomainId;
  clusters: ClusterTrend[];
  items: CatalogItem[];
  dbscanNoiseCount: number;
  provenanceNote: string;
  forecast: ForecastResponse | null;
  buildHref: (path: string) => string;
}

type ReportTab = "overview" | "clusters" | "forecasts";

export function ReportsPanel({
  domain,
  clusters,
  items,
  dbscanNoiseCount,
  provenanceNote,
  forecast,
  buildHref,
}: ReportsPanelProps) {
  const [tab, setTab] = useState<ReportTab>("overview");
  const domainLabel = domain === "fashion" ? "Fashion" : "Cars";
  const hasData = clusters.length > 0 || items.length > 0;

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
          totalImages: items.length,
          dbscanNoiseCount,
          clusters,
          forecast,
        },
        null,
        2
      ),
      "application/json"
    );
  }

  function handleExportCsv() {
    const header = "cluster_id,name,item_count,silhouette_score,trajectory\n";
    const rows = clusters
      .map(
        (c) =>
          `${c.cluster_id},"${c.name.replace(/"/g, '""')}",${c.item_count},${c.silhouette_score ?? ""},${c.trajectory}`
      )
      .join("\n");
    triggerDownload(
      `trendlens-${domain}-clusters.csv`,
      header + rows,
      "text/csv;charset=utf-8"
    );
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl font-bold text-neutral-950">
              Reports &amp; Exports ({domainLabel})
            </h1>
            <p className="mt-1 text-xs text-neutral-500">
              {provenanceNote || "Structured export of PostgreSQL cluster & Prophet outputs."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!hasData}
              onClick={handleExportCsv}
              className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
            >
              Export CSV
            </button>
            <button
              type="button"
              disabled={!hasData}
              onClick={handleExportJson}
              className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50 disabled:opacity-40"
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
              ["clusters", "Cluster Report"],
              ["forecasts", "Prophet Forecasts"],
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

        {!hasData ? (
          <p className="mt-6 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
            No data loaded for {domainLabel} &mdash; run{" "}
            <code className="font-mono">ml/run_pipeline.py</code> to generate
            reports.
          </p>
        ) : (
          <>
            {tab === "overview" && (
              <div className="mt-5 grid gap-5 lg:grid-cols-12">
                <div className="flex flex-col gap-4 rounded-xl border border-neutral-200/80 bg-neutral-50/50 p-4 sm:flex-row sm:items-center lg:col-span-8">
                  <div className="grid w-full max-w-[160px] shrink-0 grid-cols-2 gap-1.5 overflow-hidden rounded-xl bg-neutral-100">
                    {items.slice(0, 4).map((item) => {
                      const imgSrc = resolveApiMediaUrl(item.image_url);
                      return imgSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={item.id}
                          src={imgSrc}
                          alt={item.title}
                          className="h-16 w-full object-cover"
                        />
                      ) : null;
                    })}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-neutral-900">
                      {domainLabel} Live Intelligence Summary
                    </h2>
                    <p className="mt-1 text-xs text-neutral-600">
                      Traceable summary of {items.length} database images,{" "}
                      {clusters.length} K-Means clusters, {dbscanNoiseCount}{" "}
                      DBSCAN outliers (-1), and Prophet forecasts.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200/80 bg-white p-4 lg:col-span-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Database Metrics
                  </h3>
                  <ul className="mt-3 space-y-2.5 text-xs">
                    <li className="flex items-center justify-between">
                      <span className="text-neutral-600">Catalog Images</span>
                      <span className="font-bold text-neutral-900">
                        {items.length}
                      </span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-neutral-600">K-Means Clusters</span>
                      <span className="font-bold text-neutral-900">
                        {clusters.length}
                      </span>
                    </li>
                    <li className="flex items-center justify-between">
                      <span className="text-neutral-600">DBSCAN Outliers (-1)</span>
                      <span className="font-bold text-rose-700">
                        {dbscanNoiseCount}
                      </span>
                    </li>
                    {forecast && (
                      <li className="flex items-center justify-between">
                        <span className="text-neutral-600">Active 6-Mo MAPE / WAPE</span>
                        <span className="font-bold text-amber-700">
                          {forecast.holdout_mape != null ? `${forecast.holdout_mape.toFixed(2)}%` : "n/a"}
                          {" / "}
                          {forecast.holdout_wape != null ? `${forecast.holdout_wape.toFixed(2)}%` : "n/a"}
                        </span>
                      </li>
                    )}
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
                      <th className="py-2 pr-4">Name</th>
                      <th className="py-2 pr-4">Items</th>
                      <th className="py-2 pr-4">Silhouette</th>
                      <th className="py-2 pr-4">Trajectory</th>
                      <th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {clusters.map((c) => (
                      <tr key={c.cluster_id}>
                        <td className="py-2 pr-4 font-medium">#{c.cluster_id}</td>
                        <td className="py-2 pr-4">{c.name}</td>
                        <td className="py-2 pr-4">{c.item_count}</td>
                        <td className="py-2 pr-4">
                          {c.silhouette_score !== null
                            ? c.silhouette_score.toFixed(4)
                            : "—"}
                        </td>
                        <td className="py-2 pr-4">{c.trajectory}</td>
                        <td className="py-2">
                          <Link
                            href={buildHref(`/clusters/${c.cluster_id}`)}
                            className="font-semibold text-amber-700 hover:underline"
                          >
                            Open &rarr;
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tab === "forecasts" && (
              <div className="mt-5 overflow-x-auto">
                {!forecast ? (
                  <p className="text-xs text-neutral-500">
                    No active cluster forecast loaded.
                  </p>
                ) : (
                  <>
                    <p className="mb-3 text-xs text-neutral-600">
                      Cluster: <strong>{forecast.cluster_name}</strong> &middot;{" "}
                      Engine: <strong>{forecast.engine}</strong> (
                      {forecast.interval_level}) &middot; 6-Month Holdout MAPE:{" "}
                      <strong>
                        {forecast.holdout_mape != null ? `${forecast.holdout_mape.toFixed(2)}%` : "n/a"}
                      </strong>{" "}
                      &middot; WAPE:{" "}
                      <strong>
                        {forecast.holdout_wape != null ? `${forecast.holdout_wape.toFixed(2)}%` : "n/a"}
                      </strong>
                    </p>
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-neutral-200 text-neutral-500">
                        <tr>
                          <th className="py-2 pr-4">Year</th>
                          <th className="py-2 pr-4">yhat (%)</th>
                          <th className="py-2 pr-4">80% Lower</th>
                          <th className="py-2">80% Upper</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {forecast.forecasts.map((pt) => (
                          <tr key={pt.year}>
                            <td className="py-2 pr-4 font-semibold">{pt.year}</td>
                            <td className="py-2 pr-4">{pt.yhat.toFixed(2)}%</td>
                            <td className="py-2 pr-4">{pt.lower.toFixed(2)}%</td>
                            <td className="py-2">{pt.upper.toFixed(2)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
