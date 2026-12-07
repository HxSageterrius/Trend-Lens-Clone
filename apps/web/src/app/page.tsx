"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { CountUpNumber } from "@/components/CountUpNumber";
import {
  CameraIcon,
  ChatBubbleIcon,
  ExploreIcon,
  SparkleIcon,
  StarIcon,
  TrendUpIcon,
} from "@/components/Icons";
import { useTrendLens } from "@/components/TrendLensContext";
import { resolveApiMediaUrl } from "@/lib/config";

const REVIEWS_STORAGE_KEY = "trendlens_reviews_v2";

interface UserReview {
  id: string;
  domain: "fashion" | "cars";
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export default function HomePage() {
  const {
    domain,
    buildHref,
    clusters,
    items,
    trends,
    loadingData,
    setDrawerItem,
  } = useTrendLens();

  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const [reviews, setReviews] = useState<UserReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewText, setReviewText] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setReviews(parsed);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewText.trim()) return;
    const nextReview: UserReview = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      domain,
      rating: reviewRating,
      title: reviewTitle.trim() || `${domain === "fashion" ? "Fashion" : "Automobiles"} Review`,
      comment: reviewText.trim(),
      createdAt: new Date().toLocaleDateString(),
    };
    setReviews((prev) => {
      const updated = [nextReview, ...prev];
      try {
        window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage write errors
      }
      return updated;
    });
    setReviewTitle("");
    setReviewText("");
  }

  function scrollReviews(direction: "left" | "right") {
    const el = scrollTrackRef.current;
    if (!el) return;
    const offset = direction === "left" ? -320 : 320;
    el.scrollBy({ left: offset, behavior: "smooth" });
  }

  // Group live items by cluster_id so the top-to-down review shows real representative
  // images and observed categories/styles for each type of clothing or car.
  const clusterBreakdown = useMemo(() => {
    const itemsByCluster = new Map<number, typeof items>();
    for (const item of items) {
      if (item.cluster_id == null || item.is_outlier) continue;
      const list = itemsByCluster.get(item.cluster_id) ?? [];
      list.push(item);
      itemsByCluster.set(item.cluster_id, list);
    }

    return [...clusters]
      .sort((a, b) => b.item_count - a.item_count)
      .map((cluster) => {
        const clusterItems = itemsByCluster.get(cluster.cluster_id) ?? [];
        const categories = Array.from(
          new Set(
            clusterItems
              .map((it) => it.category)
              .filter((v): v is string => Boolean(v && v.trim()))
          )
        ).slice(0, 4);
        const styles = Array.from(
          new Set(
            clusterItems
              .map((it) => it.style)
              .filter((v): v is string => Boolean(v && v.trim()))
          )
        ).slice(0, 3);

        const latestShare =
          cluster.yearly_shares.length > 0
            ? cluster.yearly_shares[cluster.yearly_shares.length - 1]
            : null;

        return {
          cluster,
          representative: clusterItems[0] ?? null,
          sampleItems: clusterItems.slice(0, 4),
          categories,
          styles,
          latestShare,
        };
      });
  }, [clusters, items]);

  const domainLabel = domain === "fashion" ? "Fashion & Clothing" : "Automobiles";

  return (
    <>
      {/* Responsive Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-neutral-200/80 bg-[#EEF0F4] shadow-xs">
        <div className="grid grid-cols-1 items-stretch md:grid-cols-12">
          <div className="z-10 flex flex-col justify-between p-6 sm:p-8 lg:col-span-7 lg:p-10 md:col-span-7">
            <div>
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-neutral-200/90 bg-white/90 px-3 py-1 text-[11px] font-semibold text-neutral-700 shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <span>{domainLabel}</span>
                {trends && trends.total_images > 0 && (
                  <span className="text-neutral-500">
                    &middot; <CountUpNumber value={trends.total_images} /> images &middot;{" "}
                    <CountUpNumber value={clusters.length} /> clusters
                  </span>
                )}
              </div>

              <h1 className="mt-4 font-serif text-3xl font-bold leading-tight tracking-tight text-neutral-950 sm:text-4xl lg:text-[2.65rem]">
                Understand visual trends, without the{" "}
                <span className="text-[#E59E0B]">guesswork</span>
              </h1>

              <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-600 sm:text-[15px]">
                Explore real visual clusters in fashion and automobiles backed by
                CLIP ViT-B/32 embeddings, DBSCAN outlier audits, Prophet
                forecasting, and the Gemini AI Assistant.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href={buildHref("/explore")}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#F5B82E] px-5 py-2.5 text-xs font-semibold text-neutral-950 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-sm sm:text-sm"
              >
                <ExploreIcon className="h-4 w-4" />
                <span>Explore Catalogue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href={buildHref("/lens-scan")}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 sm:text-sm"
              >
                <CameraIcon className="h-4 w-4" />
                <span>Lens Scan</span>
              </Link>
              <Link
                href={buildHref("/trends")}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-2.5 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50 sm:text-sm"
              >
                <TrendUpIcon className="h-4 w-4" />
                <span>Prophet Trends</span>
              </Link>
              <Link
                href={buildHref("/assistant")}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 sm:text-sm"
              >
                <SparkleIcon className="h-4 w-4 text-amber-400" />
                <span>Ask AI Assistant</span>
              </Link>
            </div>
          </div>

          <div className="relative h-56 sm:h-64 md:col-span-5 md:h-auto md:min-h-[300px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/hero-banner.jpg"
              alt="Fashion and automotive visual intelligence"
              className="h-full w-full object-cover object-center"
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-[#EEF0F4] to-transparent md:inset-x-auto md:inset-y-0 md:left-0 md:h-auto md:w-20 md:bg-gradient-to-r" />
          </div>
        </div>
      </section>

      {/* Responsive 3-Step Workflow Strip */}
      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-200/80 bg-white p-4 text-xs shadow-xs sm:grid-cols-3 sm:px-5 sm:py-4">
        <div className="flex items-center gap-2.5 text-neutral-700">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-xs font-bold text-amber-900">
            1
          </span>
          <span>Select domain (Fashion or Automobiles)</span>
        </div>
        <div className="flex items-center gap-2.5 text-neutral-700">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-xs font-bold text-amber-900">
            2
          </span>
          <span>Upload a photo (&le; 5 MB) in Lens Scan</span>
        </div>
        <div className="flex items-center gap-2.5 text-neutral-700">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-xs font-bold text-amber-900">
            3
          </span>
          <span>Inspect live clusters &amp; Prophet forecasts</span>
        </div>
      </section>

      {/* Horizontal-Scrolling Review Section */}
      <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ChatBubbleIcon className="h-4 w-4 text-amber-600" />
            <div>
              <h2 className="text-base font-semibold text-neutral-950">
                Reviews &amp; Evaluation Notes
              </h2>
              <p className="text-xs text-neutral-500">
                Scroll across to read recorded reviews or add your own evaluation.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollReviews("left")}
              aria-label="Scroll reviews left"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-700 transition-colors hover:border-amber-400 hover:bg-amber-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollReviews("right")}
              aria-label="Scroll reviews right"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-700 transition-colors hover:border-amber-400 hover:bg-amber-50"
            >
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Scroll-Across Track */}
        <div
          ref={scrollTrackRef}
          className="mt-4 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
        >
          {reviews.length === 0 ? (
            <div className="flex min-w-full items-center justify-center rounded-xl border border-dashed border-neutral-200 bg-neutral-50/70 px-5 py-7 text-center text-xs text-neutral-500">
              No reviews recorded yet. Submit a review below to start the horizontal
              review feed.
            </div>
          ) : (
            reviews.map((r) => (
              <article
                key={r.id}
                className="flex min-w-[260px] max-w-[320px] shrink-0 snap-start flex-col justify-between rounded-xl border border-neutral-200/90 bg-neutral-50/70 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#FCE8B2] px-2.5 py-0.5 text-[10px] font-semibold capitalize text-amber-900">
                      {r.domain}
                    </span>
                    <span className="inline-flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <StarIcon
                          key={star}
                          className={`h-3.5 w-3.5 ${
                            star <= r.rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-neutral-300"
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <h3 className="mt-2.5 truncate text-xs font-semibold text-neutral-900">
                    {r.title}
                  </h3>
                  <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-neutral-600">
                    {r.comment}
                  </p>
                </div>
                <p className="mt-3 text-[10px] text-neutral-400">
                  Recorded {r.createdAt}
                </p>
              </article>
            ))
          )}
        </div>

        {/* Responsive Add-Review Form */}
        <form
          onSubmit={handleSaveReview}
          className="mt-4 grid grid-cols-1 gap-2.5 border-t border-neutral-100 pt-4 sm:grid-cols-12 sm:items-center"
        >
          <div className="flex items-center gap-1 sm:col-span-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setReviewRating(star)}
                className="p-0.5 transition-transform hover:scale-110"
                aria-label={`Rate ${star} stars`}
              >
                <StarIcon
                  className={`h-4 w-4 ${
                    star <= reviewRating
                      ? "fill-amber-400 text-amber-400"
                      : "text-neutral-300"
                  }`}
                />
              </button>
            ))}
          </div>
          <input
            type="text"
            value={reviewTitle}
            onChange={(e) => setReviewTitle(e.target.value)}
            placeholder="Topic (e.g. Streetwear, Sedan)"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none sm:col-span-3"
          />
          <input
            type="text"
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="Write a review or evaluation note..."
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none sm:col-span-5"
          />
          <button
            type="submit"
            className="rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800 sm:col-span-2"
          >
            Post Review
          </button>
        </form>
      </section>

      {/* Top-to-Down Review of Types of Clothes or Cars */}
      <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-neutral-950">
              Top-to-Down Review:{" "}
              {domain === "fashion"
                ? "Types of Clothes & Style Clusters"
                : "Types of Cars & Vehicle Clusters"}
            </h2>
            <p className="mt-0.5 text-xs text-neutral-500">
              Ordered top to bottom by live PostgreSQL item count for{" "}
              <span className="font-medium text-neutral-700">{domainLabel}</span>.
            </p>
          </div>
          <Link
            href={buildHref("/explore")}
            className="text-xs font-semibold text-amber-700 hover:underline"
          >
            Open Full Catalogue &rarr;
          </Link>
        </div>

        {loadingData ? (
          <div className="mt-4 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-24 animate-pulse rounded-2xl border border-neutral-200/70 bg-neutral-100"
              />
            ))}
          </div>
        ) : clusterBreakdown.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-xs text-neutral-500">
            No {domain === "fashion" ? "clothing" : "automobile"} clusters loaded in
            PostgreSQL yet. Run <code className="font-mono">ml/run_pipeline.py</code>.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {clusterBreakdown.map(
              (
                {
                  cluster,
                  representative,
                  sampleItems,
                  categories,
                  styles,
                  latestShare,
                },
                idx
              ) => {
                const thumbUrl = representative
                  ? resolveApiMediaUrl(representative.image_url)
                  : null;
                const badgeTone =
                  cluster.trajectory === "Emerging"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : cluster.trajectory === "Declining"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-neutral-100 text-neutral-700 border-neutral-200";

                return (
                  <motion.article
                    key={cluster.cluster_id}
                    initial={{ opacity: 0, y: 12 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{
                      duration: 0.24,
                      delay: Math.min(idx * 0.04, 0.24),
                      ease: "easeOut",
                    }}
                    whileHover={{ y: -2 }}
                    className="flex flex-col gap-4 rounded-2xl border border-neutral-200/90 bg-neutral-50/50 p-4 transition-colors hover:border-amber-300 hover:bg-white hover:shadow-xs sm:flex-row sm:items-center"
                  >
                    {/* Thumbnail + Rank */}
                    <div className="flex items-center gap-3 sm:shrink-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-xs font-bold text-amber-900">
                        {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => representative && setDrawerItem(representative)}
                        disabled={!representative}
                        className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 disabled:cursor-default"
                      >
                        {thumbUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumbUrl}
                            alt={cluster.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-[10px] text-neutral-400">
                            No preview
                          </span>
                        )}
                      </button>
                    </div>

                    {/* Type Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-neutral-950">
                          {cluster.name}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${badgeTone}`}
                        >
                          {cluster.trajectory}
                        </span>
                        <span className="text-xs font-medium text-neutral-500">
                          {cluster.item_count} items
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {categories.map((cat) => (
                          <span
                            key={cat}
                            className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-700 ring-1 ring-neutral-200"
                          >
                            {cat}
                          </span>
                        ))}
                        {styles.map((st) => (
                          <span
                            key={st}
                            className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200/80"
                          >
                            {st}
                          </span>
                        ))}
                      </div>

                      <p className="mt-2 text-[11px] text-neutral-500">
                        Cluster #{cluster.cluster_id}
                        {cluster.silhouette_score != null &&
                          ` · Silhouette ${cluster.silhouette_score.toFixed(3)}`}
                        {latestShare &&
                          ` · ${latestShare.year} share ${latestShare.share.toFixed(1)}%`}
                      </p>
                    </div>

                    {/* Sample Strip + Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-col sm:items-end">
                      {sampleItems.length > 1 && (
                        <div className="flex -space-x-2">
                          {sampleItems.slice(0, 3).map((s) => {
                            const sUrl = resolveApiMediaUrl(s.image_url);
                            return sUrl ? (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => setDrawerItem(s)}
                                title={s.title}
                                className="h-8 w-8 overflow-hidden rounded-full border-2 border-white bg-neutral-200 shadow-2xs hover:z-10"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={sUrl}
                                  alt={s.title}
                                  className="h-full w-full object-cover"
                                />
                              </button>
                            ) : null;
                          })}
                        </div>
                      )}

                      <Link
                        href={buildHref(`/clusters/${cluster.cluster_id}`)}
                        className="inline-flex items-center gap-1 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-800 transition-colors hover:border-amber-400 hover:bg-amber-50"
                      >
                        <span>Inspect Type</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </motion.article>
                );
              }
            )}
          </div>
        )}
      </section>
    </>
  );
}
