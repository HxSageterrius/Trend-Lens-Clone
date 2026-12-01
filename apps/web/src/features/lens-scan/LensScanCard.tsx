"use client";

import { useEffect, useRef, useState } from "react";

import { CameraIcon } from "@/components/Icons";
import { apiClient } from "@/lib/api";
import { SAMPLE_CATALOG } from "@/lib/sampleCatalog";
import type { DomainId, SearchMatch, VisualItem } from "@/types/api";

interface LensScanCardProps {
  domain: DomainId;
  mode?: "compact" | "full";
  autoScanItem?: VisualItem | null;
  onClearAutoScan?: () => void;
  onSelectMatchItem?: (item: VisualItem) => void;
}

export function LensScanCard({
  domain,
  mode = "compact",
  autoScanItem = null,
  onClearAutoScan,
  onSelectMatchItem,
}: LensScanCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [inputTab, setInputTab] = useState<"upload" | "url">("upload");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [matches, setMatches] = useState<SearchMatch[] | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setMatches(null);
    setFileName(file.name);
    setPreviewUrl(URL.createObjectURL(file));
    setLoading(true);
    try {
      const res = await apiClient.searchSimilar(domain, file, 6);
      setMatches(res.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Visual search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLocalAssetScan(url: string, label: string) {
    setPreviewUrl(url);
    setFileName(label);
    setError(null);
    setLoading(true);
    try {
      const resp = await fetch(url);
      const blob = await resp.blob();
      const file = new File(
        [blob],
        `${label.toLowerCase().replace(/\s+/g, "-")}.jpg`,
        { type: blob.type || "image/jpeg" }
      );
      const res = await apiClient.searchSimilar(domain, file, 6);
      setMatches(res.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Visual search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleRemoteUrlScan(url: string) {
    setError(null);
    setMatches(null);
    setPreviewUrl(url);
    setFileName("Remote URL query");
    setLoading(true);
    try {
      const res = await apiClient.searchByUrl(domain, url, 6);
      setMatches(res.matches);
    } catch (err) {
      setError(err instanceof Error ? err.message : "URL search failed.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!autoScanItem) return;
    void handleLocalAssetScan(autoScanItem.image_path, autoScanItem.title);
    onClearAutoScan?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoScanItem]);

  const displaySampleMatches = SAMPLE_CATALOG.filter((item) =>
    domain === "automobiles"
      ? item.domain === "automobiles"
      : item.domain === "fashion"
  ).slice(0, 3);

  const dropzone = (
    <div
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
      className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-7 text-center transition-colors ${
        dragActive
          ? "border-amber-400 bg-amber-50/50"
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
          if (file) void handleFile(file);
        }}
      />

      {previewUrl ? (
        <div className="flex flex-col items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={fileName ?? "Uploaded query"}
            className="h-24 w-24 rounded-lg border border-neutral-200 object-cover"
          />
          <span className="max-w-[200px] truncate text-xs text-neutral-600">
            {fileName}
          </span>
        </div>
      ) : (
        <>
          <svg
            className="h-8 w-8 text-neutral-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.6}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M12 12v7m0-7l-3 3m3-3l3 3"
            />
          </svg>
          <p className="mt-2 text-xs font-medium text-neutral-700">
            Drag and drop an image here
          </p>
          <p className="text-[11px] text-neutral-400">or</p>
        </>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={loading}
        className="mt-2.5 rounded-full bg-amber-400 px-5 py-1.5 text-xs font-semibold text-neutral-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
      >
        {loading ? "Analyzing..." : "Choose image"}
      </button>
      <p className="mt-2 text-[11px] text-neutral-400">
        Supports: PNG, JPG, WebP (&le; 5 MB)
      </p>
    </div>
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
                onClick={() => {
                  setPreviewUrl(null);
                  setFileName(null);
                  setMatches(null);
                  setError(null);
                }}
                className="text-xs font-medium text-neutral-500 hover:text-neutral-900"
              >
                Reset
              </button>
            )}
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Find similar styles or vehicles instantly
          </p>

          <div className="mt-3.5">{dropzone}</div>

          {error && (
            <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          )}

          {matches !== null && matches.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {matches.slice(0, 3).map((m) => (
                <li key={m.item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectMatchItem?.(m.item)}
                    className="flex w-full items-center justify-between rounded-lg border border-neutral-200 px-2.5 py-1.5 text-left text-xs hover:border-amber-400 hover:bg-amber-50/40"
                  >
                    <span className="truncate font-medium text-neutral-800">
                      {m.item.title}
                    </span>
                    <span className="ml-2 shrink-0 font-semibold text-amber-700">
                      {Math.max(0, m.score * 100).toFixed(0)}%
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-[11px] text-neutral-500">
          <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-neutral-300 text-[10px] font-bold">
            i
          </span>
          <span>
            Your images are processed securely and not stored permanently.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-7">
        <h2 className="font-serif text-2xl font-bold text-neutral-950">
          Lens Scan
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Upload an image or paste an HTTP(S) image URL to find visually similar
          items.
        </p>

        <div className="mt-4 inline-flex rounded-xl border border-neutral-200 bg-neutral-50 p-1">
          <button
            type="button"
            onClick={() => setInputTab("upload")}
            className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
              inputTab === "upload"
                ? "bg-amber-100 text-neutral-950 shadow-2xs"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            Upload Image
          </button>
          <button
            type="button"
            onClick={() => setInputTab("url")}
            className={`rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
              inputTab === "url"
                ? "bg-amber-100 text-neutral-950 shadow-2xs"
                : "text-neutral-600 hover:text-neutral-900"
            }`}
          >
            Paste URL
          </button>
        </div>

        <div className="mt-4">
          {inputTab === "upload" ? (
            dropzone
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (imageUrlInput.trim()) {
                  void handleRemoteUrlScan(imageUrlInput.trim());
                }
              }}
              className="flex gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-4"
            >
              <input
                type="url"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="https://example.com/image.jpg"
                aria-label="Image URL"
                className="flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-xs focus:border-amber-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                {loading ? "Scanning..." : "Scan"}
              </button>
            </form>
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5">
          <p className="text-xs font-medium text-neutral-600">
            Or try these examples (runs live Cosine similarity):
          </p>
          <div className="mt-2.5 grid grid-cols-4 gap-3">
            {SAMPLE_CATALOG.slice(0, 4).map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() =>
                  void handleLocalAssetScan(sample.imageUrl, sample.title)
                }
                title={`Scan ${sample.title}`}
                className="group overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 transition-all hover:border-amber-400"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={sample.imageUrl}
                  alt={sample.title}
                  className="h-20 w-full object-cover transition-transform group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        </div>
      </section>

      <aside className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-5">
        <div>
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-neutral-900">
              Top Matches
            </h3>
            <span className="text-xs font-medium text-neutral-500">
              {loading
                ? "Ranking..."
                : matches
                  ? `${matches.length} live`
                  : "Preview"}
            </span>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3" aria-busy="true" aria-label="Loading matches">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-18 animate-pulse rounded-xl bg-neutral-100 motion-reduce:animate-none"
                />
              ))}
            </div>
          ) : (
            <>
              {matches && matches.length > 0 && (
                <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 text-xs">
                  <p className="font-semibold text-neutral-900">
                    Best Match: {matches[0].item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] capitalize text-neutral-600">
                    Matched attributes:{" "}
                    {Object.entries(matches[0].item.attributes)
                      .filter(([, v]) => v !== null && v !== undefined)
                      .slice(0, 3)
                      .map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`)
                      .join(" · ")}
                  </p>
                </div>
              )}
              <ul className="mt-4 space-y-3">
              {matches && matches.length > 0
                ? matches.map((m) => {
                    const pct = Math.max(0, Math.min(100, m.score * 100));
                    return (
                      <li key={m.item.id}>
                        <button
                          type="button"
                          onClick={() => onSelectMatchItem?.(m.item)}
                          className="flex w-full items-center gap-3 rounded-xl border border-neutral-100 bg-neutral-50/70 p-2.5 text-left transition-colors hover:border-amber-400 hover:bg-amber-50/40"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.item.image_path}
                            alt={m.item.title}
                            className="h-14 w-14 shrink-0 rounded-lg border border-neutral-200 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-neutral-900">
                              {m.item.title}
                            </p>
                            <p className="text-[11px] capitalize text-neutral-500">
                              {m.item.domain}
                            </p>
                            <div className="mt-1.5 flex items-center gap-2">
                              <span className="text-[11px] font-bold text-neutral-900">
                                {pct.toFixed(1)}% Match
                              </span>
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
                                <div
                                  className="h-full rounded-full bg-amber-400"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })
                : displaySampleMatches.map((item) => {
                    const pct = item.matchScore * 100;
                    return (
                      <li
                        key={item.id}
                        className="flex items-center gap-3 rounded-xl border border-neutral-100 bg-neutral-50/70 p-2.5"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-14 w-14 shrink-0 rounded-lg border border-neutral-200 object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-neutral-900">
                            {item.title}
                          </p>
                          <p className="text-[11px] capitalize text-neutral-500">
                            {item.domain}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2">
                            <span className="text-[11px] font-bold text-neutral-900">
                              {pct.toFixed(1)}% Match
                            </span>
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-200">
                              <div
                                className="h-full rounded-full bg-amber-400"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
            </ul>
            </>
          )}
        </div>

        <p className="mt-4 rounded-lg bg-neutral-50 px-3 py-2 text-[11px] text-neutral-500">
          Visual similarity scores indicate visual resemblance, not exact
          identification.
        </p>
      </aside>
    </div>
  );
}
