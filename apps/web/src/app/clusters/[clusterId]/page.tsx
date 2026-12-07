"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

import { TrendChart } from "@/components/TrendChart";
import { useTrendLens } from "@/components/TrendLensContext";
import { apiClient } from "@/lib/api";
import { resolveApiMediaUrl } from "@/lib/config";
import type { CatalogItem, ForecastResponse } from "@/types/api";

export default function ClusterDetailPage() {
  const params = useParams<{ clusterId: string }>();
  const clusterId = Number(params.clusterId);
  const { domain, clusters, buildHref, setDrawerItem } = useTrendLens();

  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [members, setMembers] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const clusterMeta = clusters.find((c) => c.cluster_id === clusterId);

  useEffect(() => {
    if (Number.isNaN(clusterId)) {
      setError("Invalid cluster identifier.");
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      apiClient.getForecast(domain, clusterId),
      apiClient.getCatalog(domain, { clusterId, limit: 100 }),
    ])
      .then(([fcRes, catRes]) => {
        if (!active) return;
        setForecast(fcRes);
        setMembers(catRes.items);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load cluster detail."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [domain, clusterId]);

  const exemplarSrc = resolveApiMediaUrl(clusterMeta?.exemplar_url);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-4">
          {exemplarSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={exemplarSrc}
              alt={clusterMeta?.name ?? `Cluster ${clusterId}`}
              className="h-16 w-16 rounded-xl border border-neutral-200 object-cover"
            />
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                {domain} &middot; Cluster #{clusterId}
              </span>
              {clusterMeta && (
                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">
                  Trajectory: {clusterMeta.trajectory}
                </span>
              )}
              {clusterMeta?.silhouette_score !== null &&
                clusterMeta?.silhouette_score !== undefined && (
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-700">
                    Silhouette: {clusterMeta.silhouette_score.toFixed(4)}
                  </span>
                )}
            </div>
            <h1 className="mt-1 font-serif text-2xl font-bold text-neutral-950">
              {forecast?.cluster_name ?? clusterMeta?.name ?? `Cluster #${clusterId}`}
            </h1>
            <p className="text-xs text-neutral-500">
              {members.length} catalogue items assigned &middot;{" "}
              {members.filter((m) => m.is_outlier).length} flagged by DBSCAN (-1)
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Link
            href={buildHref("/trends")}
            className="rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
          >
            &larr; All Trends
          </Link>
          <Link
            href={buildHref("/explore")}
            className="rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800"
          >
            Explore Catalogue
          </Link>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-6 text-xs text-red-700"
        >
          {error}
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-8">
              <h2 className="mb-3 text-base font-semibold text-neutral-900">
                Monthly Share History &amp; Prophet Forecast (2026–2028)
              </h2>
              <TrendChart forecast={forecast} loading={loading} error={error} />
            </section>

            <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-4">
              <h2 className="text-base font-semibold text-neutral-900">
                Yearly Shares &amp; Projections
              </h2>
              {forecast && (
                <p className="mt-1 text-xs text-neutral-500">
                  Engine: <strong>{forecast.engine}</strong> ({forecast.interval_level})
                  <br />
                  6-Month Holdout MAPE:{" "}
                  <strong>
                    {forecast.holdout_mape != null ? `${forecast.holdout_mape.toFixed(2)}%` : "n/a"}
                  </strong>
                  <br />
                  6-Month Holdout WAPE:{" "}
                  <strong>
                    {forecast.holdout_wape != null ? `${forecast.holdout_wape.toFixed(2)}%` : "n/a"}
                  </strong>
                </p>
              )}

              {clusterMeta && clusterMeta.yearly_shares.length > 0 && (
                <div className="mt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
                    Observed Yearly Share
                  </p>
                  <ul className="mt-1.5 divide-y divide-neutral-100 text-xs">
                    {clusterMeta.yearly_shares.map((s) => (
                      <li
                        key={s.year}
                        className="flex items-center justify-between py-1.5"
                      >
                        <span className="font-medium text-neutral-700">
                          {s.year}
                        </span>
                        <span className="font-semibold text-neutral-900">
                          {s.share.toFixed(2)}% ({s.label})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {forecast && forecast.forecasts.length > 0 && (
                <div className="mt-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                    Prophet 80% Forecasts
                  </p>
                  <ul className="mt-1.5 divide-y divide-neutral-100 text-xs">
                    {forecast.forecasts.map((f) => (
                      <li
                        key={f.year}
                        className="flex items-center justify-between py-1.5"
                      >
                        <span className="font-semibold text-neutral-800">
                          {f.year}
                        </span>
                        <span className="text-neutral-700">
                          <strong>{f.yhat.toFixed(2)}%</strong> ({f.lower.toFixed(1)}–
                          {f.upper.toFixed(1)}%)
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-neutral-900">
              Cluster Member Images ({members.length})
            </h2>
            {loading ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-44 animate-pulse rounded-xl bg-neutral-100"
                  />
                ))}
              </div>
            ) : members.length === 0 ? (
              <p className="mt-4 text-xs text-neutral-500">
                No catalogue images found in this cluster.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {members.map((item) => {
                  const imgSrc = resolveApiMediaUrl(item.image_url);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDrawerItem(item)}
                      className="group overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50 text-left hover:border-amber-400"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100">
                        {imgSrc && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imgSrc}
                            alt={item.title}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                        {item.is_outlier && (
                          <span className="absolute left-2 top-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                            DBSCAN -1
                          </span>
                        )}
                      </div>
                      <div className="bg-white p-3">
                        <p className="truncate text-xs font-semibold text-neutral-900">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {item.item_id} &middot; {item.taken_on}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
