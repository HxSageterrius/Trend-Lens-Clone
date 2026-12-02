"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import type {
  CatalogItem,
  ClusterTrend,
  DomainId,
  ForecastResponse,
} from "@/types/api";

interface AssistantPanelProps {
  domain: DomainId;
  clusters: ClusterTrend[];
  items: CatalogItem[];
  dbscanNoiseCount: number;
  forecast: ForecastResponse | null;
  apiError: string | null;
  buildHref: (path: string) => string;
  initialPrompt?: string | null;
}

interface ChatMessage {
  role: "assistant" | "user";
  text: string;
  href?: string;
  linkLabel?: string;
}

const SUGGESTED_PROMPTS = [
  "What are the top clusters in this domain?",
  "How many DBSCAN noise outliers were detected?",
  "What does the Prophet forecast show?",
  "How does CLIP similarity ranking work?",
];

export function AssistantPanel({
  domain,
  clusters,
  items,
  dbscanNoiseCount,
  forecast,
  apiError,
  buildHref,
  initialPrompt = null,
}: AssistantPanelProps) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: `Grounded AI Assistant ready for ${domain}. Answers reflect live PostgreSQL clusters, DBSCAN noise counts, and Prophet forecasts only.`,
    },
  ]);

  function buildGroundedReply(question: string): ChatMessage {
    if (apiError) {
      return {
        role: "assistant",
        text: `Live API is currently unavailable (${apiError}). No forecast or cluster figures can be reported until PostgreSQL and FastAPI (:8000) are connected.`,
      };
    }

    const q = question.toLowerCase();
    if (q.includes("similarity") || q.includes("clip") || q.includes("lens")) {
      return {
        role: "assistant",
        text:
          items.length > 0
            ? `Lens Scan extracts 512-dim L2-normalized CLIP ViT-B/32 embeddings and scores all ${items.length} ${domain} images via cosine dot product to return the top-3 clusters.`
            : `No catalogue embeddings are loaded for ${domain}. Run ml/run_pipeline.py before using Lens Scan.`,
        href: buildHref("/lens-scan"),
        linkLabel: "Open Lens Scan →",
      };
    }

    if (items.length === 0 || clusters.length === 0) {
      return {
        role: "assistant",
        text: `No data is loaded in PostgreSQL for '${domain}'. Run ml/run_pipeline.py to compute clusters, DBSCAN outliers, and Prophet forecasts.`,
      };
    }

    if (q.includes("outlier") || q.includes("dbscan") || q.includes("noise")) {
      const outliers = items.filter((item) => item.is_outlier);
      return {
        role: "assistant",
        text:
          outliers.length > 0
            ? `DBSCAN (-1 noise audit) flagged ${dbscanNoiseCount} outlier item(s) out of ${items.length} total in ${domain}, starting with "${outliers[0].title}" (${outliers[0].item_id}).`
            : `DBSCAN flagged 0 noise (-1) items across ${items.length} loaded ${domain} records.`,
        href: buildHref("/explore"),
        linkLabel: "Inspect Outliers in Explore →",
      };
    }

    if (
      q.includes("forecast") ||
      q.includes("prophet") ||
      q.includes("chart") ||
      q.includes("yhat") ||
      q.includes("mape")
    ) {
      if (!forecast || forecast.forecasts.length === 0) {
        return {
          role: "assistant",
          text: `No Prophet forecast rows are loaded for the active ${domain} cluster yet.`,
          href: buildHref("/trends"),
          linkLabel: "Open Trends →",
        };
      }
      const lastYr = forecast.forecasts[forecast.forecasts.length - 1];
      return {
        role: "assistant",
        text: `${forecast.engine} forecast for "${forecast.cluster_name}" (${forecast.trajectory}): ${lastYr.year} projected share yhat=${lastYr.yhat.toFixed(1)}% (${forecast.interval_level} interval: ${lastYr.lower.toFixed(1)}–${lastYr.upper.toFixed(1)}%), 6-month holdout MAPE=${forecast.holdout_mape.toFixed(2)}%.`,
        href: buildHref(`/clusters/${forecast.cluster_id}`),
        linkLabel: "Open Cluster Detail →",
      };
    }

    const sorted = [...clusters].sort((a, b) => b.item_count - a.item_count);
    const top = sorted[0];
    return {
      role: "assistant",
      text: `PostgreSQL currently stores ${clusters.length} K-Means clusters across ${items.length} ${domain} images. Largest cluster: "${top.name}" (${top.item_count} items, ${top.trajectory} trajectory).`,
      href: buildHref(`/clusters/${top.cluster_id}`),
      linkLabel: `View ${top.name} →`,
    };
  }

  function handleAsk(question: string) {
    const trimmed = question.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      { role: "user", text: trimmed },
      buildGroundedReply(trimmed),
    ]);
    setInput("");
  }

  useEffect(() => {
    if (!initialPrompt) return;
    setMessages((prev) => [
      ...prev,
      { role: "user", text: initialPrompt },
      buildGroundedReply(initialPrompt),
    ]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  return (
    <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-neutral-950">
            AI Assistant ({domain})
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Grounded strictly on live PostgreSQL clusters, DBSCAN counts, and
            Prophet forecast intervals.
          </p>
        </div>
        <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700">
          {clusters.length} clusters &middot; {items.length} items loaded
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => handleAsk(prompt)}
            className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:border-amber-400 hover:bg-amber-50/70"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="mt-4 max-h-96 space-y-3 overflow-y-auto rounded-xl border border-neutral-100 bg-neutral-50/50 p-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${
              msg.role === "user" ? "items-end" : "items-start"
            }`}
          >
            <div
              className={`max-w-xl rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-neutral-900 text-white"
                  : "border border-neutral-200 bg-white text-neutral-800 shadow-2xs"
              }`}
            >
              <p>{msg.text}</p>
              {msg.href && msg.linkLabel && (
                <Link
                  href={msg.href}
                  className="mt-2 inline-block font-semibold text-amber-700 hover:underline"
                >
                  {msg.linkLabel}
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk(input);
        }}
        className="mt-4 flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about clusters, DBSCAN outliers, or Prophet forecasts..."
          aria-label="Ask AI Assistant"
          className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-full bg-[#F5B82E] px-5 py-2.5 text-xs font-semibold text-neutral-950 transition-colors hover:bg-amber-300"
        >
          Ask
        </button>
      </form>
    </section>
  );
}
