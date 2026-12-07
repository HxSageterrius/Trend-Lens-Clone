"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { TrendChart } from "@/components/TrendChart";
import { useTrendLens } from "@/components/TrendLensContext";
import { apiClient } from "@/lib/api";
import type { ForecastResponse } from "@/types/api";

export default function TrendsPage() {
  const {
    domain,
    buildHref,
    trends,
    clusters,
    selectedClusterId,
    setSelectedClusterId,
    forecast,
    loadingData,
    loadingForecast,
    forecastError,
  } = useTrendLens();

  const [windowFilter, setWindowFilter] = useState<"3y" | "all">("all");
  const [compareClusterId, setCompareClusterId] = useState<number | null>(null);
  const [compareForecast, setCompareForecast] =
    useState<ForecastResponse | null>(null);

  useEffect(() => {
    setCompareClusterId(null);
    setCompareForecast(null);
  }, [domain]);

  useEffect(() => {
    if (compareClusterId === null) {
      setCompareForecast(null);
      return;
    }
    let active = true;
    apiClient
      .getForecast(domain, compareClusterId)
      .then((res) => {
        if (active) setCompareForecast(res);
      })
      .catch(() => {
        if (active) setCompareForecast(null);
      });
    return () => {
      active = false;
    };
  }, [domain, compareClusterId]);

  const activeCluster = clusters.find((c) => c.cluster_id === selectedClusterId);
  const latestHist =
    forecast && forecast.history.length > 0
      ? forecast.history[forecast.history.length - 1]
      : null;
  const firstForecast =
    forecast && forecast.forecasts.length > 0 ? forecast.forecasts[0] : null;
  const lastForecast =
    forecast && forecast.forecasts.length > 0
      ? forecast.forecasts[forecast.forecasts.length - 1]
      : null;

  return (
    <section className="grid gap-6 lg:grid-cols-12">
      <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-2xl font-bold text-neutral-950">
              Trend Analysis ({domain})
            </h1>
            <p className="text-xs text-neutral-500">
              Prophet 36-month forecasts (2026–2028) with 80% uncertainty intervals
              and 6-month holdout MAPE &amp; WAPE.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-[11px]">
              {(
                [
                  ["3y", "3Y"],
                  ["all", "All"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setWindowFilter(id)}
                  className={`rounded-full px-2.5 py-1 font-medium ${
                    windowFilter === id
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-600"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {clusters.length > 0 && (
              <select
                aria-label="Select visual cluster"
                value={selectedClusterId ?? ""}
                onChange={(e) => setSelectedClusterId(Number(e.target.value))}
                className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
              >
                {clusters.map((c) => (
                  <option key={c.cluster_id} value={c.cluster_id}>
                    {c.name} ({c.item_count})
                  </option>
                ))}
              </select>
            )}
            {clusters.length > 1 && (
              <select
                aria-label="Compare with cluster"
                value={compareClusterId ?? ""}
                onChange={(e) =>
                  setCompareClusterId(
                    e.target.value ? Number(e.target.value) : null
                  )
                }
                className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-neutral-700"
              >
                <option value="">Compare vs...</option>
                {clusters
                  .filter((c) => c.cluster_id !== selectedClusterId)
                  .map((c) => (
                    <option key={c.cluster_id} value={c.cluster_id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            )}
          </div>
        </div>

        <TrendChart
          forecast={forecast}
          compareForecast={compareForecast}
          windowFilter={windowFilter}
          loading={loadingData || loadingForecast}
          error={forecastError}
        />

        {forecast && forecast.forecasts.length > 0 && (
          <div className="mt-5 overflow-x-auto rounded-xl border border-neutral-100">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-neutral-500">
                <tr>
                  <th className="px-3 py-2">Horizon Year</th>
                  <th className="px-3 py-2">Forecast (yhat)</th>
                  <th className="px-3 py-2">80% Lower</th>
                  <th className="px-3 py-2">80% Upper</th>
                  <th className="px-3 py-2">Engine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {forecast.forecasts.map((pt) => (
                  <tr key={pt.year}>
                    <td className="px-3 py-2 font-semibold">{pt.year}</td>
                    <td className="px-3 py-2 font-medium">
                      {pt.yhat.toFixed(2)}%
                    </td>
                    <td className="px-3 py-2">{pt.lower.toFixed(2)}%</td>
                    <td className="px-3 py-2">{pt.upper.toFixed(2)}%</td>
                    <td className="px-3 py-2 text-neutral-500">
                      {forecast.engine}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-neutral-900">
            Live Forecast Metrics
          </h2>
          {!forecast ? (
            <p className="mt-3 text-xs text-neutral-500">
              No forecast loaded yet.
            </p>
          ) : (
            <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-neutral-50 p-3">
                <dt className="text-[11px] text-neutral-500">Latest Observed</dt>
                <dd className="mt-1 text-base font-bold text-neutral-900">
                  {latestHist ? `${latestHist.share.toFixed(1)}%` : "—"}
                </dd>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <dt className="text-[11px] text-amber-800">
                  {lastForecast ? `${lastForecast.year} Forecast` : "Forecast"}
                </dt>
                <dd className="mt-1 text-base font-bold text-amber-900">
                  {lastForecast ? `${lastForecast.yhat.toFixed(1)}%` : "—"}
                </dd>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3">
                <dt className="text-[11px] text-neutral-500">Holdout MAPE / WAPE</dt>
                <dd className="mt-1 text-base font-bold text-neutral-900">
                  {forecast.holdout_mape != null ? `${forecast.holdout_mape.toFixed(2)}%` : "n/a"}
                  {" / "}
                  {forecast.holdout_wape != null ? `${forecast.holdout_wape.toFixed(2)}%` : "n/a"}
                </dd>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3">
                <dt className="text-[11px] text-neutral-500">Trajectory</dt>
                <dd className="mt-1 text-base font-bold text-neutral-900">
                  {forecast.trajectory}
                </dd>
              </div>
            </dl>
          )}
          {firstForecast && (
            <p className="mt-3 text-[11px] text-neutral-500">
              {firstForecast.year} 80% range: {firstForecast.lower.toFixed(1)}%–
              {firstForecast.upper.toFixed(1)}%
            </p>
          )}
          {activeCluster && (
            <Link
              href={buildHref(`/clusters/${activeCluster.cluster_id}`)}
              className="mt-4 block w-full rounded-full bg-[#F5B82E] py-2 text-center text-xs font-semibold text-neutral-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-sm"
            >
              Open Cluster #{activeCluster.cluster_id} Detail &rarr;
            </Link>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-neutral-900">
            Cluster Summary ({trends?.total_images ?? 0} total images)
          </h2>
          {clusters.length === 0 ? (
            <p className="mt-2 text-xs text-neutral-500">
              No clusters loaded for {domain}.
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-xs">
              {clusters.map((c, idx) => {
                const sharePct =
                  trends && trends.total_images > 0
                    ? Math.min(100, (c.item_count / trends.total_images) * 100)
                    : 0;
                return (
                  <motion.li
                    key={c.cluster_id}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{
                      duration: 0.22,
                      delay: Math.min(idx * 0.03, 0.2),
                      ease: "easeOut",
                    }}
                    whileHover={{ y: -2 }}
                    className={`rounded-xl border px-3 py-2 transition-colors ${
                      c.cluster_id === selectedClusterId
                        ? "border-amber-400 bg-amber-50/50"
                        : "border-neutral-200 hover:border-amber-300"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setSelectedClusterId(c.cluster_id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate font-semibold text-neutral-900">
                          {c.name}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {c.trajectory} &middot; {c.item_count} items
                        </p>
                      </button>
                      <Link
                        href={buildHref(`/clusters/${c.cluster_id}`)}
                        className="ml-2 shrink-0 text-[11px] font-semibold text-amber-700 hover:underline"
                      >
                        Detail
                      </Link>
                    </div>
                    {sharePct > 0 && (
                      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-neutral-100">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.5, ease: "easeOut" }}
                          style={{ width: `${sharePct}%`, originX: 0 }}
                          className="h-full rounded-full bg-amber-400"
                        />
                      </div>
                    )}
                  </motion.li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </section>
  );
}
