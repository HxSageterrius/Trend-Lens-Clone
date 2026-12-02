"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { apiClient } from "@/lib/api";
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
  selectedClusterId?: number | null;
  forecast: ForecastResponse | null;
  apiError: string | null;
  buildHref: (path: string) => string;
  initialPrompt?: string | null;
}

interface ChatMessage {
  role: "assistant" | "user" | "error";
  text: string;
  model?: string;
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
  selectedClusterId = null,
  apiError,
  initialPrompt = null,
}: AssistantPanelProps) {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [previousInteractionId, setPreviousInteractionId] = useState<string | null>(
    null
  );
  const [activeModel, setActiveModel] = useState<string>("Gemini Interactions API");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: `Grounded Gemini Assistant ready for ${domain}. Questions are answered via the Gemini API strictly from your live PostgreSQL clusters, DBSCAN noise counts (${dbscanNoiseCount}), and Prophet forecasts.`,
    },
  ]);

  // Reset conversation thread cleanly when switching between Fashion and Cars
  useEffect(() => {
    setPreviousInteractionId(null);
    setMessages([
      {
        role: "assistant",
        text: `Switched domain context to ${domain}. Ask about live clusters, DBSCAN noise items, or Prophet 2026–2028 forecasts.`,
      },
    ]);
  }, [domain]);

  async function handleAsk(question: string) {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);

    if (apiError) {
      setMessages((prev) => [
        ...prev,
        {
          role: "error",
          text: `Live API is unavailable (${apiError}). Start FastAPI on :8000 with PostgreSQL connected before querying Gemini.`,
        },
      ]);
      return;
    }

    setLoading(true);
    try {
      const res = await apiClient.askAssistant({
        domain,
        question: trimmed,
        cluster_id: selectedClusterId,
        previous_interaction_id: previousInteractionId,
      });
      setPreviousInteractionId(res.interaction_id || null);
      setActiveModel(res.model);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: res.answer,
          model: res.model,
          href: res.recommended_route ?? undefined,
          linkLabel: res.recommended_route ? "Open related view →" : undefined,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "error",
          text:
            err instanceof Error
              ? err.message
              : "Gemini AI Assistant request failed.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialPrompt) return;
    void handleAsk(initialPrompt);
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
            Powered by Gemini API ({activeModel}) &middot; grounded strictly on
            live PostgreSQL data.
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
            disabled={loading}
            onClick={() => void handleAsk(prompt)}
            className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:border-amber-400 hover:bg-amber-50/70 disabled:opacity-50"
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
              className={`max-w-xl whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "bg-neutral-900 text-white"
                  : msg.role === "error"
                    ? "border border-red-200 bg-red-50 text-red-800"
                    : "border border-neutral-200 bg-white text-neutral-800 shadow-2xs"
              }`}
            >
              <p>{msg.text}</p>
              {msg.model && (
                <p className="mt-1.5 text-[10px] font-medium text-neutral-400">
                  Model: {msg.model}
                </p>
              )}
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
        {loading && (
          <div className="flex items-start">
            <div className="rounded-2xl border border-neutral-200 bg-white px-4 py-2.5 text-xs text-neutral-500">
              Querying Gemini with live PostgreSQL context...
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleAsk(input);
        }}
        className="mt-4 flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="Ask Gemini about clusters, DBSCAN outliers, or Prophet forecasts..."
          aria-label="Ask AI Assistant"
          className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded-full bg-[#F5B82E] px-5 py-2.5 text-xs font-semibold text-neutral-950 transition-colors hover:bg-amber-300 disabled:opacity-60"
        >
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>
    </section>
  );
}
