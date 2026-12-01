"use client";

import { useEffect, useRef, useState } from "react";

import type { DomainId, ForecastPoint, VisualCluster, VisualItem } from "@/types/api";

interface AssistantPanelProps {
  domain: DomainId;
  clusters: VisualCluster[];
  outliers: VisualItem[];
  forecastPoints: ForecastPoint[];
  initialPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onNavigate?: (target: "explore" | "lens-scan" | "trends") => void;
}

interface ChatMessage {
  role: "assistant" | "user";
  text: string;
  action?: { label: string; target: "explore" | "lens-scan" | "trends" };
}

const SUGGESTED_PROMPTS = [
  "What are the latest trends in this domain?",
  "How many emerging outliers were detected?",
  "What does the Prophet forecast show?",
  "Explain visual similarity",
];

export function AssistantPanel({
  domain,
  clusters,
  outliers,
  forecastPoints,
  initialPrompt = null,
  onClearInitialPrompt,
  onNavigate,
}: AssistantPanelProps) {
  const lastHandledPromptRef = useRef<string | null>(null);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: `Hello! I'm your TrendLens assistant for ${
        domain === "fashion" ? "Fashion & Clothing" : "Automobiles"
      }. Ask me about active clusters, DBSCAN outliers, or Prophet forecasts.`,
    },
  ]);

  function buildReply(question: string): ChatMessage {
    const q = question.toLowerCase();
    if (q.includes("similarity") || q.includes("clip") || q.includes("similar")) {
      return {
        role: "assistant",
        text: "Lens Scan extracts L2-normalized visual embeddings and ranks catalog items by Cosine similarity dot product.",
        action: { label: "Open Lens Scan →", target: "lens-scan" },
      };
    }
    if (q.includes("outlier") || q.includes("dbscan") || q.includes("emerging")) {
      return {
        role: "assistant",
        text:
          outliers.length > 0
            ? `DBSCAN currently flags ${outliers.length} emerging outlier(s) in ${domain}, including "${outliers[0].title}".`
            : `No DBSCAN outliers are flagged for ${domain} yet.`,
        action: { label: "Inspect in Explore →", target: "explore" },
      };
    }
    if (q.includes("forecast") || q.includes("prophet") || q.includes("chart") || q.includes("grow")) {
      const future = forecastPoints.filter((p) => p.is_forecast);
      if (future.length > 0) {
        const latest = future[future.length - 1];
        return {
          role: "assistant",
          text: `Prophet projects yhat=${latest.yhat.toFixed(1)}% (interval: ${latest.yhat_lower.toFixed(1)}–${latest.yhat_upper.toFixed(1)}%) by ${latest.ds}.`,
          action: { label: "Open Trend Analysis →", target: "trends" },
        };
      }
      return {
        role: "assistant",
        text: `Showing active forecast trajectory for ${domain}.`,
        action: { label: "Open Trend Analysis →", target: "trends" },
      };
    }
    if (clusters.length > 0) {
      const top = clusters[0];
      return {
        role: "assistant",
        text: `There are ${clusters.length} active K-Means clusters in ${domain}. The largest is "${top.label}" with ${top.item_count} items.`,
        action: { label: "Browse Clusters →", target: "explore" },
      };
    }
    return {
      role: "assistant",
      text: `Active domain is ${domain}. Try Lens Scan or Explore to inspect visual trends.`,
    };
  }

  function handleAsk(question: string) {
    const trimmed = question.trim();
    if (!trimmed) return;
    const reply = buildReply(trimmed);
    setMessages((prev) => [...prev, { role: "user", text: trimmed }, reply]);
    setInput("");
  }

  useEffect(() => {
    if (!initialPrompt || lastHandledPromptRef.current === initialPrompt) return;
    lastHandledPromptRef.current = initialPrompt;
    handleAsk(initialPrompt);
    onClearInitialPrompt?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <section className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-8">
        <div>
          <h2 className="font-serif text-2xl font-bold text-neutral-950">
            TrendLens AI Assistant
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Ask anything about {domain} clusters, outliers, or Prophet forecasts.
          </p>

          <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-xl border border-neutral-100 bg-neutral-50/70 p-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-neutral-900 text-white"
                      : "border border-neutral-200 bg-white text-neutral-800"
                  }`}
                >
                  {msg.text}
                </div>
                {msg.action && onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate(msg.action!.target)}
                    className="mt-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-200"
                  >
                    {msg.action.label}
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleAsk(prompt)}
                className="rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-medium text-neutral-700 transition-colors hover:bg-neutral-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(input);
          }}
          className="mt-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your question..."
            className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
          >
            Send
          </button>
        </form>
      </section>

      <aside className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-4">
        <h3 className="text-sm font-semibold text-neutral-900">
          Popular Questions
        </h3>
        <ul className="mt-3 space-y-2">
          {SUGGESTED_PROMPTS.map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() => handleAsk(q)}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50/60 px-3 py-2 text-left text-xs text-neutral-700 transition-colors hover:bg-amber-50/60"
              >
                {q}
              </button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
