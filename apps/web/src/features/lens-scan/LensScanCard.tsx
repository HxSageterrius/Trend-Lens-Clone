"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { CountUpNumber } from "@/components/CountUpNumber";
import { CameraIcon } from "@/components/Icons";
import { apiClient } from "@/lib/api";
import { resolveApiMediaUrl } from "@/lib/config";
import type {
  CatalogItem,
  DomainId,
  SimilarityClusterMatch,
} from "@/types/api";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);

function inferImageMimeType(file: File): string | null {
  const mime = file.type.toLowerCase().trim();
  if (mime === "image/jpg") return "image/jpeg";
  if (ALLOWED_MIME_TYPES.has(mime)) return mime;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  return null;
}

interface LensScanCardProps {
  domain: DomainId;
  mode?: "compact" | "full";
  sampleItems?: CatalogItem[];
  buildHref: (path: string) => string;
}

function MatchScoreRing({ pct }: { pct: number }) {
  const prefersReducedMotion = useReducedMotion();
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference * (1 - Math.max(0, Math.min(100, pct)) / 100);

  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
      <svg viewBox="0 0 40 40" className="h-11 w-11 -rotate-90" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="3.5"
        />
        <motion.circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={
            prefersReducedMotion
              ? { strokeDashoffset: targetOffset }
              : { strokeDashoffset: circumference }
          }
          animate={{ strokeDashoffset: targetOffset }}
          transition={{ duration: 0.65, ease: "easeOut" }}
        />
      </svg>
      <span className="absolute text-[9px] font-bold text-neutral-900">
        <CountUpNumber value={pct} decimals={0} suffix="%" />
      </span>
    </div>
  );
}

export function LensScanCard({
  domain,
  mode = "compact",
  sampleItems = [],
  buildHref,
}: LensScanCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<SimilarityClusterMatch[] | null>(null);

  useEffect(() => {
    setPreviewUrl(null);
    setFileName(null);
    setMatches(null);
    setError(null);
  }, [domain]);

  function resetScan() {
    setPreviewUrl(null);
    setFileName(null);
    setMatches(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleFile(file: File) {
    setError(null);
    setMatches(null);
    const resolvedMime = inferImageMimeType(file);
    if (!resolvedMime) {
      setError("Unsupported file type. Upload a PNG, JPG, or WebP image.");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError("File exceeds the 5 MB upload limit (SRS FR-4.2 / NFR-7).");
      return;
    }

    const uploadFile =
      file.type === resolvedMime
        ? file
        : new File([file], file.name, { type: resolvedMime });

    setFileName(file.name);
    setPreviewUrl(URL.createObjectURL(file));
    setLoading(true);
    try {
      const res = await apiClient.postSimilarity(domain, uploadFile);
      setMatches(res.matches);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "CLIP similarity search failed."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleCatalogItemScan(item: CatalogItem) {
    const mediaUrl = resolveApiMediaUrl(item.image_url);
    if (!mediaUrl) return;
    setPreviewUrl(mediaUrl);
    setFileName(item.title);
    setError(null);
    setMatches(null);
    setLoading(true);
    try {
      const resp = await fetch(mediaUrl);
      if (!resp.ok) {
        throw new Error(`Could not fetch image (${resp.status}).`);
      }
      const blob = await resp.blob();
      const file = new File([blob], `${item.item_id}.jpg`, {
        type: blob.type || "image/jpeg",
      });
      const res = await apiClient.postSimilarity(domain, file);
      setMatches(res.matches);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "CLIP similarity search failed."
      );
    } finally {
      setLoading(false);
    }
  }

  const dropzone = (
    <motion.div
      animate={{ scale: dragActive ? 1.01 : 1 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleFile(file);
      }}
      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-all duration-200 ${
        dragActive
          ? "animate-pulse border-amber-400 bg-amber-50/70 ring-4 ring-amber-200/50 motion-reduce:animate-none"
          : "border-neutral-200 bg-neutral-50/60"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void handleFile(file);
        }}
      />

      {previewUrl ? (
        <div className="flex flex-col items-center gap-2">
          <div className="relative h-24 w-24 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt={fileName ?? "Uploaded query"}
              className="h-full w-full object-cover"
            />
            {loading && !prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ top: "4%" }}
                animate={{ top: ["4%", "92%", "4%"] }}
                transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute inset-x-0 h-0.5 bg-amber-400 shadow-[0_0_8px_2px_rgba(245,158,11,0.7)]"
              />
            )}
          </div>
          <span className="max-w-[200px] truncate text-xs text-neutral-600">
            {fileName}
          </span>
        </div>
      ) : (
        <p className="text-xs font-medium text-neutral-700">
          Drag and drop an image here
        </p>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
        className="mt-2.5 rounded-full bg-amber-400 px-5 py-1.5 text-xs font-semibold text-neutral-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-sm disabled:opacity-60 disabled:hover:translate-y-0"
      >
        {loading ? "Embedding with CLIP..." : "Choose image"}
      </button>
      <p className="mt-2 text-[11px] text-neutral-400">
        PNG, JPG, WebP &le; 5 MB &middot; CLIP ViT-B/32 (512-dim)
      </p>
    </motion.div>
  );

  if (mode === "compact") {
    return (
      <div className="flex h-full flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <CameraIcon className="h-4 w-4 text-neutral-700" />
              <h2 className="text-base font-semibold text-neutral-900">
                Lens Scan
              </h2>
            </div>
            {previewUrl && (
              <button
                type="button"
                onClick={resetScan}
                className="text-xs font-medium text-neutral-500 hover:text-neutral-900"
              >
                Reset
              </button>
            )}
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Find top-3 matching {domain} style clusters
          </p>

          <div className="mt-3.5">{dropzone}</div>

          {error && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {matches && matches.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {matches.slice(0, 3).map((m) => (
                <li key={m.cluster_id}>
                  <Link
                    href={buildHref(`/clusters/${m.cluster_id}`)}
                    className="flex w-full items-center justify-between rounded-lg border border-neutral-200 px-2.5 py-1.5 text-left text-xs hover:border-amber-400 hover:bg-amber-50/40"
                  >
                    <span className="truncate font-medium text-neutral-800">
                      {m.name}
                    </span>
                    <span className="ml-2 shrink-0 font-semibold text-amber-700">
                      {Math.max(0, m.similarity * 100).toFixed(1)}%
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Link
          href={buildHref("/lens-scan")}
          className="mt-3 block rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-center text-[11px] font-medium text-neutral-700 hover:border-amber-300 hover:bg-amber-50/50"
        >
          Open Full Lens Scan &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-7">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="font-serif text-2xl font-bold text-neutral-950">
              Lens Scan ({domain})
            </h1>
            <p className="mt-1 text-xs text-neutral-500">
              Upload an image (&le; 5 MB) to extract a 512-dim CLIP ViT-B/32 vector
              and rank the top-3 closest visual clusters.
            </p>
          </div>
          {(previewUrl || matches || error) && (
            <button
              type="button"
              onClick={resetScan}
              className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-600 hover:border-amber-400 hover:text-neutral-950"
            >
              Reset
            </button>
          )}
        </div>

        <div className="mt-4">{dropzone}</div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
          >
            {error}
          </div>
        )}

        <div className="mt-5">
          <p className="text-xs font-medium text-neutral-600">
            Test with a real catalogue item:
          </p>
          {sampleItems.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-500">
              No live catalogue items loaded yet &mdash; upload a photo directly
              or run <code className="font-mono">ml/run_pipeline.py</code>.
            </p>
          ) : (
            <div className="mt-2.5 grid grid-cols-4 gap-3">
              {sampleItems.slice(0, 4).map((item) => {
                const imgSrc = resolveApiMediaUrl(item.image_url);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void handleCatalogItemScan(item)}
                    title={`Scan ${item.title}`}
                    className="group overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 transition-all hover:border-amber-400"
                  >
                    {imgSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imgSrc}
                        alt={item.title}
                        className="h-20 w-full object-cover transition-transform group-hover:scale-105"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <aside className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-5">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-neutral-900">
              Top-3 Matching Clusters
            </h2>
            <span className="text-xs font-medium text-neutral-500">
              {loading
                ? "Scoring..."
                : matches
                  ? `${matches.length} matched`
                  : "Awaiting upload"}
            </span>
          </div>

          {loading ? (
            <div
              className="mt-4 space-y-3"
              aria-busy="true"
              aria-label="Loading matches"
            >
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="flex animate-pulse items-center gap-3 rounded-xl border border-neutral-200/70 bg-neutral-50 p-2.5 motion-reduce:animate-none"
                >
                  <div className="h-14 w-14 shrink-0 rounded-lg bg-neutral-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-3/5 rounded bg-neutral-200" />
                    <div className="h-2.5 w-2/5 rounded bg-neutral-200/80" />
                  </div>
                  <div className="h-11 w-11 shrink-0 rounded-full bg-neutral-200" />
                </div>
              ))}
            </div>
          ) : matches && matches.length > 0 ? (
            <ul className="mt-4 space-y-3">
              {matches.map((m, idx) => {
                const pct = Math.max(0, Math.min(100, m.similarity * 100));
                const exemplarSrc = resolveApiMediaUrl(m.exemplar_url);
                return (
                  <motion.li
                    key={m.cluster_id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.06, ease: "easeOut" }}
                  >
                    <Link
                      href={buildHref(`/clusters/${m.cluster_id}`)}
                      className="flex w-full items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50/70 p-2.5 text-left transition-colors hover:border-amber-400 hover:bg-amber-50/40"
                    >
                      {exemplarSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={exemplarSrc}
                          alt={m.name}
                          className="h-14 w-14 shrink-0 rounded-lg border border-neutral-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-xs font-bold text-neutral-500">
                          #{m.cluster_id}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-neutral-900">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          Cluster #{m.cluster_id} &middot; {m.item_count} items
                        </p>
                        <p className="mt-1 text-[11px] font-semibold text-neutral-800">
                          <CountUpNumber value={pct} decimals={1} suffix="% cosine" />
                        </p>
                      </div>
                      <MatchScoreRing pct={pct} />
                    </Link>
                  </motion.li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
              No image scanned yet. Upload an image (&le; 5 MB) to retrieve the
              closest visual clusters from PostgreSQL + CLIP `.npy` vectors.
            </div>
          )}
        </div>

        <p className="mt-4 rounded-lg bg-neutral-50 px-3 py-2 text-[11px] text-neutral-500">
          Ranked strictly via live 512-dim CLIP ViT-B/32 cosine similarity.
        </p>
      </aside>
    </div>
  );
}
