"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  CameraIcon,
  ChatBubbleIcon,
  LightbulbIcon,
  SparkleIcon,
  TrendUpIcon,
} from "@/components/Icons";
import { TrendChart } from "@/components/TrendChart";
import { useTrendLens } from "@/components/TrendLensContext";
import { LensScanCard } from "@/features/lens-scan/LensScanCard";
import { resolveApiMediaUrl } from "@/lib/config";

export default function HomePage() {
  const router = useRouter();
  const {
    domain,
    buildHref,
    clusters,
    items,
    forecast,
    loadingData,
    loadingForecast,
    forecastError,
    setDrawerItem,
  } = useTrendLens();

  const [windowFilter, setWindowFilter] = useState<"3y" | "all">("all");
  const [homePrompt, setHomePrompt] = useState("");
  const [reviews, setReviews] = useState<{ rating: number; comment: string }[]>(
    []
  );
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewText.trim()) return;
    setReviews((prev) => [
      { rating: reviewRating, comment: reviewText.trim() },
      ...prev,
    ]);
    setReviewText("");
  }

  return (
    <>
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-neutral-200/80 bg-[#EEF0F4] shadow-xs">
        <div className="grid items-center sm:grid-cols-12">
          <div className="z-10 p-6 sm:col-span-7 lg:p-7">
            <h1 className="font-serif text-2xl font-bold leading-tight tracking-tight text-neutral-950 sm:text-3xl lg:text-4xl">
              Understand visual trends, without the{" "}
              <span className="text-[#E59E0B]">guesswork</span>
            </h1>
            <p className="mt-2.5 max-w-md text-xs leading-relaxed text-neutral-600 sm:text-sm">
              Explore emerging clusters in fashion and cars backed by CLIP
              ViT-B/32 embeddings, DBSCAN outlier audits, and Prophet
              forecasting.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href={buildHref("/explore")}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#F5B82E] px-5 py-2 text-xs font-semibold text-neutral-950 shadow-2xs transition-colors hover:bg-amber-300"
              >
                <TrendUpIcon className="h-3.5 w-3.5" />
                <span>Explore clusters &rarr;</span>
              </Link>
              <Link
                href={buildHref("/lens-scan")}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
              >
                <CameraIcon className="h-3.5 w-3.5" />
                <span>Scan an image</span>
              </Link>
            </div>
          </div>

          <div className="relative h-48 sm:col-span-5 sm:h-full sm:min-h-[230px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-banner.jpg"
              alt="Fashion and automotive visual intelligence"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#EEF0F4] to-transparent" />
          </div>
        </div>
      </section>

      {/* 3-Step Onboarding Strip */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200/80 bg-white px-5 py-3.5 text-xs shadow-xs">
        <span className="font-semibold text-neutral-900">Start here:</span>
        <div className="flex flex-1 flex-wrap items-center justify-around gap-3 text-neutral-600">
          <span className="inline-flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
              1
            </span>
            Select domain (Fashion or Cars)
          </span>
          <span className="text-neutral-300">&rarr;</span>
          <span className="inline-flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
              2
            </span>
            Upload a photo (&le; 5 MB)
          </span>
          <span className="text-neutral-300">&rarr;</span>
          <span className="inline-flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
              3
            </span>
            Inspect live clusters &amp; Prophet forecasts
          </span>
        </div>
      </section>

      {/* 3-Column Bento Grid */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <LensScanCard
            domain={domain}
            mode="compact"
            buildHref={buildHref}
          />
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendUpIcon className="h-4 w-4 text-neutral-700" />
              <h2 className="text-base font-semibold text-neutral-900">
                Prophet Forecast
              </h2>
            </div>
            <select
              aria-label="Select forecast window"
              value={windowFilter}
              onChange={(e) => setWindowFilter(e.target.value as "3y" | "all")}
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700"
            >
              <option value="all">Full History + 2026–2028</option>
              <option value="3y">Last 36 Months + 2026–2028</option>
            </select>
          </div>
          <TrendChart
            forecast={forecast}
            windowFilter={windowFilter}
            loading={loadingData || loadingForecast}
            error={forecastError}
          />
          <Link
            href={buildHref("/trends")}
            className="mt-2 block text-right text-[11px] font-semibold text-amber-700 hover:underline"
          >
            Open Full Trend Analysis &rarr;
          </Link>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-4">
          <div>
            <div className="flex items-center gap-2">
              <LightbulbIcon className="h-4 w-4" />
              <h2 className="text-base font-semibold text-neutral-900">
                Pipeline Architecture
              </h2>
            </div>

            <ol className="mt-4 space-y-3 text-xs">
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                  1
                </span>
                <div>
                  <p className="font-semibold text-neutral-900">Datasets</p>
                  <p className="text-[11px] text-neutral-500">
                    Real fashion &amp; Stanford Cars subsets persisted in Postgres
                  </p>
                </div>
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                  2
                </span>
                <div>
                  <p className="font-semibold text-neutral-900">
                    CLIP ViT-B/32 &amp; ResNet-50
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    512-dim L2-normalized vectors in NumPy .npy matrices
                  </p>
                </div>
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                  3
                </span>
                <div>
                  <p className="font-semibold text-neutral-900">
                    K-Means + DBSCAN
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Cosine silhouette k selection + density outlier audit (-1)
                  </p>
                </div>
              </li>
              <li className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                  4
                </span>
                <div>
                  <p className="font-semibold text-neutral-900">
                    Prophet 2026–2028
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    80% intervals + 6-month holdout MAPE evaluation
                  </p>
                </div>
              </li>
            </ol>
          </div>

          <Link
            href={buildHref("/guide")}
            className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            <span>Feature Guide &rarr;</span>
          </Link>
        </div>
      </section>

      {/* Bottom 2-Column Row: Inline AI Assistant + Recent Feedback */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center gap-2">
            <SparkleIcon className="h-4 w-4 text-amber-400" />
            <div>
              <h2 className="text-base font-semibold text-neutral-900">
                AI Assistant
              </h2>
              <p className="text-[11px] text-neutral-500">
                Ask grounded questions about live clusters and Prophet outputs.
              </p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {[
              "What are the top clusters?",
              "How many outliers?",
              "What does Prophet forecast?",
            ].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() =>
                  router.push(
                    `${buildHref("/assistant")}&prompt=${encodeURIComponent(prompt)}`
                  )
                }
                className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium text-neutral-700 hover:bg-amber-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const target = homePrompt.trim()
                ? `${buildHref("/assistant")}&prompt=${encodeURIComponent(homePrompt.trim())}`
                : buildHref("/assistant");
              router.push(target);
            }}
            className="mt-3 flex items-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50"
          >
            <input
              type="text"
              value={homePrompt}
              onChange={(e) => setHomePrompt(e.target.value)}
              placeholder="Ask AI Assistant..."
              className="flex-1 bg-transparent px-3.5 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Open AI Assistant"
              className="bg-[#F5B82E] px-4 py-2.5 text-xs font-bold text-neutral-950 transition-colors hover:bg-amber-300"
            >
              &#10148;
            </button>
          </form>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChatBubbleIcon className="h-4 w-4 text-neutral-700" />
              <h2 className="text-base font-semibold text-neutral-900">
                Session Notes
              </h2>
            </div>
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  className={`text-sm ${
                    star <= reviewRating ? "text-amber-400" : "text-neutral-300"
                  }`}
                  aria-label={`Rate ${star} stars`}
                >
                  &#9733;
                </button>
              ))}
            </div>
          </div>

          {reviews.length === 0 ? (
            <p className="my-3 text-center text-xs text-neutral-500">
              No session notes posted yet.
            </p>
          ) : (
            <ul className="my-2 max-h-20 space-y-1.5 overflow-y-auto text-xs">
              {reviews.map((r, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between rounded-lg bg-neutral-50 px-2.5 py-1.5"
                >
                  <span className="truncate text-neutral-700">{r.comment}</span>
                  <span className="ml-2 shrink-0 text-amber-500">
                    {"★".repeat(r.rating)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleSaveReview} className="flex gap-2">
            <input
              type="text"
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Record an evaluation note..."
              className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs focus:border-amber-400 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-full bg-neutral-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
            >
              Add
            </button>
          </form>
        </div>
      </section>

      {/* Live Catalogue Highlights */}
      <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-neutral-900">
            Live Catalogue Highlights ({domain}) &middot; {clusters.length}{" "}
            Clusters
          </h2>
          <Link
            href={buildHref("/explore")}
            className="text-xs font-semibold text-neutral-600 hover:text-neutral-950"
          >
            View All &rarr;
          </Link>
        </div>
        {items.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-5 text-center text-xs text-neutral-500">
            No catalogue items loaded for {domain}.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.slice(0, 8).map((item) => {
              const imgSrc = resolveApiMediaUrl(item.image_url);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDrawerItem(item)}
                  className="group overflow-hidden rounded-xl border border-neutral-200/80 bg-neutral-50 text-left transition-all hover:border-amber-400 hover:shadow-xs"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-neutral-100">
                    {imgSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imgSrc}
                        alt={item.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                  </div>
                  <div className="bg-white p-2.5">
                    <p className="truncate text-xs font-semibold text-neutral-900">
                      {item.title}
                    </p>
                    <p className="text-[10px] capitalize text-neutral-500">
                      {item.is_outlier
                        ? "DBSCAN -1"
                        : `Cluster #${item.cluster_id ?? "—"}`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
