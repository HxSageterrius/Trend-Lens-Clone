"use client";

import { useMemo, useState } from "react";

import { SearchIcon } from "@/components/Icons";
import type { DomainInfo, VisualCluster, VisualItem } from "@/types/api";

interface ExplorePanelProps {
  domainInfo: DomainInfo | null;
  items: VisualItem[];
  clusters: VisualCluster[];
  outliers: VisualItem[];
  selectedClusterId: number | null;
  onSelectCluster: (clusterId: number) => void;
  onSelectItem: (item: VisualItem) => void;
  loading: boolean;
}

type StatusFilter = "All" | "Standard" | "Outliers";

export function ExplorePanel({
  domainInfo,
  items,
  clusters,
  outliers,
  selectedClusterId,
  onSelectCluster,
  onSelectItem,
  loading,
}: ExplorePanelProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [activeAttr, setActiveAttr] = useState<{ key: string; val: string } | null>(null);
  const [query, setQuery] = useState("");

  const availableAttrChips = useMemo(() => {
    if (!domainInfo) return [];
    const chips: { key: string; label: string; val: string }[] = [];
    for (const f of domainInfo.filters.slice(0, 3)) {
      const seen = new Set<string>();
      for (const item of items) {
        const raw = item.attributes[f.key];
        if (raw !== null && raw !== undefined && String(raw).trim()) {
          const val = String(raw).trim();
          if (!seen.has(val)) {
            seen.add(val);
            chips.push({ key: f.key, label: `${f.label}: ${val}`, val });
          }
        }
      }
    }
    return chips;
  }, [domainInfo, items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter === "Outliers" && !item.is_outlier) return false;
      if (statusFilter === "Standard" && item.is_outlier) return false;
      if (
        activeAttr &&
        String(item.attributes[activeAttr.key] ?? "").toLowerCase() !==
          activeAttr.val.toLowerCase()
      ) {
        return false;
      }
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.external_id.toLowerCase().includes(q) ||
          Object.values(item.attributes).some(
            (v) => v !== null && String(v).toLowerCase().includes(q)
          )
        );
      }
      return true;
    });
  }, [items, statusFilter, activeAttr, query]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-bold text-neutral-950">
              Explore Visual Trends
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Click any item card to inspect metadata, find similar visuals, or
              view cluster forecasts.
            </p>
          </div>
          <div className="relative w-full max-w-xs">
            <SearchIcon className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-neutral-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search within explore..."
              aria-label="Search within explore"
              className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-1.5 pl-8 pr-4 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {(["All", "Standard", "Outliers"] as const).map((pill) => {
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
                {pill === "Outliers" ? "Emerging Outliers ↗" : pill}
              </button>
            );
          })}

          {availableAttrChips.map((chip) => {
            const active =
              activeAttr?.key === chip.key && activeAttr?.val === chip.val;
            return (
              <button
                key={`${chip.key}-${chip.val}`}
                type="button"
                onClick={() =>
                  setActiveAttr(active ? null : { key: chip.key, val: chip.val })
                }
                className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  active
                    ? "bg-amber-400 text-neutral-950"
                    : "border border-neutral-200 bg-neutral-50 text-neutral-700 hover:bg-amber-50"
                }`}
              >
                {chip.label}
              </button>
            );
          })}

          {(activeAttr || statusFilter !== "All" || query.trim()) && (
            <button
              type="button"
              onClick={() => {
                setActiveAttr(null);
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
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100 motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <p className="mt-6 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
            No items match the selected filters.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectItem(item)}
                className="group overflow-hidden rounded-2xl border border-neutral-200/80 bg-neutral-50 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_path}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-xs ${
                      item.is_outlier
                        ? "border-amber-200 bg-amber-50/95 text-amber-800"
                        : "border-neutral-200 bg-white/90 text-neutral-700"
                    }`}
                  >
                    {item.is_outlier ? "Outlier" : `Cluster #${item.cluster_id ?? "—"}`}
                  </span>
                </div>
                <div className="bg-white p-3">
                  <p className="truncate text-xs font-semibold text-neutral-900">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] capitalize text-neutral-500">
                    {Object.values(item.attributes)
                      .filter((v) => v !== null && v !== undefined)
                      .slice(0, 2)
                      .join(" · ")}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-neutral-900">
              Visual Clusters (K-Means)
            </h3>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-600">
              {clusters.length}
            </span>
          </div>
          <ul className="mt-4 space-y-2">
            {clusters.map((cluster) => {
              const active = cluster.id === selectedClusterId;
              return (
                <li key={cluster.id}>
                  <button
                    type="button"
                    onClick={() => onSelectCluster(cluster.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                      active
                        ? "border-amber-400 bg-amber-50/70"
                        : "border-neutral-200 hover:bg-neutral-50"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-neutral-900">
                        {cluster.label}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        Cluster #{cluster.cluster_index} &middot; Click to view
                        forecast
                      </p>
                    </div>
                    <span className="rounded-full bg-neutral-900 px-2.5 py-0.5 font-medium text-white">
                      {cluster.item_count} items
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-neutral-900">
              Emerging Outliers (DBSCAN)
            </h3>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
              {outliers.length}
            </span>
          </div>
          {outliers.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-500">
              No DBSCAN outliers flagged for this domain.
            </p>
          ) : (
            <ul className="mt-4 space-y-2">
              {outliers.map((item) => (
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
                        {item.external_id}
                        {item.observed_date ? ` · ${item.observed_date}` : ""}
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
