"use client";

import Link from "next/link";

import { resolveApiMediaUrl } from "@/lib/config";
import type { CatalogItem } from "@/types/api";

interface ItemDetailDrawerProps {
  item: CatalogItem | null;
  buildHref: (path: string) => string;
  onClose: () => void;
}

export function ItemDetailDrawer({
  item,
  buildHref,
  onClose,
}: ItemDetailDrawerProps) {
  if (!item) return null;
  const imgSrc = resolveApiMediaUrl(item.image_url);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-neutral-950/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center justify-between border-b border-neutral-100 pb-4">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-600">
                {item.domain}
              </span>
              <h2 className="mt-0.5 font-serif text-xl font-bold text-neutral-950">
                {item.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail drawer"
              className="rounded-full border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100"
            >
              Close
            </button>
          </div>

          <div className="mt-4 overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50">
            {imgSrc && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imgSrc}
                alt={item.title}
                className="h-60 w-full object-cover"
              />
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700">
              {item.item_id}
            </span>
            {item.cluster_id !== null && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                K-Means Cluster #{item.cluster_id}
              </span>
            )}
            {item.is_outlier && (
              <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
                DBSCAN Noise (-1)
              </span>
            )}
            <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700">
              Date: {item.taken_on}
            </span>
          </div>

          <div className="mt-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Dataset Manifest Metadata
            </h3>
            <dl className="mt-2 divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-neutral-50/50 text-xs">
              <div className="flex items-center justify-between px-3.5 py-2">
                <dt className="text-neutral-500">Category</dt>
                <dd className="font-semibold capitalize text-neutral-900">
                  {item.category ?? "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2">
                <dt className="text-neutral-500">Style</dt>
                <dd className="font-semibold capitalize text-neutral-900">
                  {item.style ?? "—"}
                </dd>
              </div>
              {Object.entries(item.metadata)
                .slice(0, 8)
                .map(([key, val]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-4 px-3.5 py-2"
                  >
                    <dt className="capitalize text-neutral-500">
                      {key.replace(/_/g, " ")}
                    </dt>
                    <dd className="truncate font-semibold text-neutral-900">
                      {val !== null && val !== undefined && String(val).trim()
                        ? String(val)
                        : "—"}
                    </dd>
                  </div>
                ))}
            </dl>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 border-t border-neutral-100 pt-4">
          {item.cluster_id !== null && (
            <Link
              href={buildHref(`/clusters/${item.cluster_id}`)}
              onClick={onClose}
              className="w-full rounded-full bg-amber-400 py-2.5 text-center text-xs font-semibold text-neutral-950 transition-colors hover:bg-amber-300"
            >
              Open Cluster #{item.cluster_id} Detail &rarr;
            </Link>
          )}
          <Link
            href={buildHref("/lens-scan")}
            onClick={onClose}
            className="w-full rounded-full border border-neutral-300 bg-white py-2.5 text-center text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
          >
            Go to Lens Scan
          </Link>
        </div>
      </div>
    </div>
  );
}
