"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { SearchIcon } from "@/components/Icons";
import { resolveApiMediaUrl } from "@/lib/config";
import type { CatalogItem, ClusterTrend, DomainId } from "@/types/api";

interface ExplorePanelProps {
  domain: DomainId;
  provenanceNote: string;
  items: CatalogItem[];
  clusters: ClusterTrend[];
  dbscanNoiseCount: number;
  loading: boolean;
  error: string | null;
  buildHref: (path: string) => string;
  onSelectItem: (item: CatalogItem) => void;
}

type StatusFilter = "All" | "Clustered" | "Outliers";

export function ExplorePanel({
  domain,
  provenanceNote,
  items,
  clusters,
  dbscanNoiseCount,
  loading,
  error,
  buildHref,
  onSelectItem,
}: ExplorePanelProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [activeCluster, setActiveCluster] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const categoryChips = useMemo(() => {
    const seen = new Set<string>();
    for (const item of items) {
      if (item.category && item.category.trim()) {
        seen.add(item.category.trim().toLowerCase());
      }
    }
    return Array.from(seen).sort().slice(0, 8);
  }, [items]);

  const outlierItems = useMemo(
    () => items.filter((item) => item.is_outlier),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter === "Outliers" && !item.is_outlier) return false;
      if (statusFilter === "Clustered" && item.is_outlier) return false;
      if (activeCluster !== null && item.cluster_id !== activeCluster) {
        return false;
      }
      if (
        activeCategory &&
        (item.category ?? "").toLowerCase() !== activeCategory
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.item_id.toLowerCase().includes(q) ||
          (item.category ?? "").toLowerCase().includes(q) ||
          (item.style ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, statusFilter, activeCluster, activeCategory, query]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-serif text-2xl font-bold text-neutral-950">
              Explore Visual Catalogue ({domain})
            </h1>
            <p className="mt-1 text-xs text-neutral-500">
              {provenanceNote ||
                "Click any item to inspect dataset annotations or open its K-Means cluster."}
            </p>
          </div>
          <div className="relative w-full max-w-xs">
            <SearchIcon className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-neutral-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter loaded items..."
              aria-label="Filter loaded items"
              className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-1.5 pl-8 pr-4 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(["All", "Clustered", "Outliers"] as const).map((pill) => {
            const active = statusFilter === pill;
            return (
              <button
                key={pill}
                type="button"
                onClick={() => setStatusFilter(pill)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-neutral-900 text-white"
                    : "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                {pill === "Outliers"
                  ? `DBSCAN Noise -1 (${outlierItems.length})`
                  : pill}
              </button>
            );
          })}

          {categoryChips.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(active ? null : cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  active
                    ? "bg-amber-400 text-neutral-950"
                    : "border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-amber-50"
                }`}
              >
                {cat}
              </button>
            );
          })}

          {(activeCategory ||
            activeCluster !== null ||
            statusFilter !== "All" ||
            query.trim()) && (
            <button
              type="button"
              onClick={() => {
                setActiveCategory(null);
                setActiveCluster(null);
                setStatusFilter("All");
                setQuery("");
              }}
              className="text-xs font-medium text-amber-700 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <div
            className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            aria-busy="true"
          >
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100 motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : error ? (
          <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-6 text-center text-xs text-red-700">
            Unable to load catalogue: {error}
          </p>
        ) : items.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
            No data loaded for {domain} &mdash; run <code className="font-mono">ml/run_pipeline.py</code>.
          </p>
        ) : filteredItems.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
            No items match the selected filters.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredItems.map((item) => {
              const imgSrc = resolveApiMediaUrl(item.image_url);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="group overflow-hidden rounded-2xl border border-neutral-200/80 bg-neutral-50 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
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
                    <span
                      className={`absolute left-2.5 top-2.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-xs ${
                        item.is_outlier
                          ? "border-rose-200 bg-rose-50/95 text-rose-800"
                          : "border-neutral-200 bg-white/90 text-neutral-700"
                      }`}
                    >
                      {item.is_outlier
                        ? "DBSCAN -1"
                        : `Cluster #${item.cluster_id ?? "—"}`}
                    </span>
                  </div>
                  <div className="bg-white p-3">
                    <p className="truncate text-xs font-semibold text-neutral-900">
                      {item.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] capitalize text-neutral-500">
                      {[item.category, item.style, item.taken_on]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900">
              Visual Clusters (K-Means)
            </h2>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600">
              {clusters.length}
            </span>
          </div>
          {clusters.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-500">
              No clusters loaded.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {clusters.map((cluster, idx) => (
                <motion.li
                  key={cluster.cluster_id}
                  initial={{ opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min(idx * 0.03, 0.2),
                    ease: "easeOut",
                  }}
                  whileHover={{ y: -2 }}
                  className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs transition-colors hover:border-amber-400 hover:shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCluster(
                        activeCluster === cluster.cluster_id
                          ? null
                          : cluster.cluster_id
                      )
                    }
                    className="flex-1 text-left"
                  >
                    <p className="font-semibold text-neutral-900">
                      {cluster.name}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      Cluster #{cluster.cluster_id} &middot; Trajectory:{" "}
                      {cluster.trajectory} &middot; {cluster.item_count} items
                    </p>
                  </button>
                  <Link
                    href={buildHref(`/clusters/${cluster.cluster_id}`)}
                    className="shrink-0 rounded-full bg-neutral-900 px-3 py-1 font-medium text-white hover:bg-neutral-800"
                  >
                    Detail &rarr;
                  </Link>
                </motion.li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900">
              DBSCAN Outlier Audit (-1 Noise)
            </h2>
            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
              {dbscanNoiseCount}
            </span>
          </div>
          {outlierItems.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-500">
              {items.length === 0
                ? "No data loaded."
                : "No DBSCAN noise (-1) items flagged for this domain."}
            </p>
          ) : (
            <ul className="mt-4 max-h-80 space-y-2 overflow-y-auto">
              {outlierItems.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="flex w-full items-center justify-between rounded-xl border border-neutral-200 px-3.5 py-2.5 text-left text-xs transition-colors hover:border-amber-400 hover:bg-amber-50/40"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-neutral-900">
                        {item.title}
                      </p>
                      <p className="truncate text-[11px] text-neutral-500">
                        {item.item_id} &middot; {item.taken_on}
                      </p>
                    </div>
                    <span className="ml-2 shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      Inspect &rarr;
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
