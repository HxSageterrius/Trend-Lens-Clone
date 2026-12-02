import { appConfig } from "@/lib/config";
import type {
  AssistantRequest,
  AssistantResponse,
  CatalogResponse,
  DomainId,
  DomainsResponse,
  ForecastResponse,
  HealthResponse,
  SimilarityResponse,
  TrendsResponse,
} from "@/types/api";

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${appConfig.apiBaseUrl}${path}`, {
    ...init,
    cache: "no-store",
  });
  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const err = (await response.json()) as { detail?: string };
      if (err.detail) detail = err.detail;
    } catch {
      // Ignore non-JSON error bodies
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export const apiClient = {
  getHealth: () => fetchJson<HealthResponse>("/health"),
  getDomains: () => fetchJson<DomainsResponse>("/domains"),
  getTrends: (domain: DomainId) =>
    fetchJson<TrendsResponse>(`/trends?domain=${encodeURIComponent(domain)}`),
  getForecast: (domain: DomainId, clusterId: number) =>
    fetchJson<ForecastResponse>(
      `/forecast?domain=${encodeURIComponent(domain)}&cluster_id=${clusterId}`
    ),
  getCatalog: (
    domain: DomainId,
    params?: {
      clusterId?: number | null;
      q?: string;
      outlier?: boolean | null;
      limit?: number;
      offset?: number;
    }
  ) => {
    const sp = new URLSearchParams({ domain });
    if (params?.clusterId !== undefined && params.clusterId !== null) {
      sp.set("cluster_id", String(params.clusterId));
    }
    if (params?.q?.trim()) {
      sp.set("q", params.q.trim());
    }
    if (params?.outlier !== undefined && params.outlier !== null) {
      sp.set("outlier", String(params.outlier));
    }
    if (params?.limit !== undefined) {
      sp.set("limit", String(params.limit));
    }
    if (params?.offset !== undefined) {
      sp.set("offset", String(params.offset));
    }
    return fetchJson<CatalogResponse>(`/catalog?${sp.toString()}`);
  },
  postSimilarity: (domain: DomainId, file: File) => {
    const body = new FormData();
    body.append("file", file);
    return fetchJson<SimilarityResponse>(
      `/similarity?domain=${encodeURIComponent(domain)}`,
      {
        method: "POST",
        body,
      }
    );
  },
  askAssistant: (payload: AssistantRequest) =>
    fetchJson<AssistantResponse>("/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};
