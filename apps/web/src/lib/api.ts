import { appConfig } from "@/lib/config";
import type {
  ClustersResponse,
  DomainId,
  DomainsResponse,
  ForecastResponse,
  HealthResponse,
  ItemsResponse,
  OutliersResponse,
  SearchResponse,
} from "@/types/api";

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${appConfig.apiBaseUrl}${path}`, init);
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
  getClusters: (domain: DomainId) =>
    fetchJson<ClustersResponse>(`/${domain}/clusters`),
  getOutliers: (domain: DomainId) =>
    fetchJson<OutliersResponse>(`/${domain}/outliers`),
  getItems: (
    domain: DomainId,
    params?: { q?: string; attrKey?: string; attrVal?: string }
  ) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.attrKey && params?.attrVal) {
      sp.set("attr_key", params.attrKey);
      sp.set("attr_val", params.attrVal);
    }
    const qs = sp.toString();
    return fetchJson<ItemsResponse>(`/${domain}/items${qs ? `?${qs}` : ""}`);
  },
  getForecast: (domain: DomainId, clusterId: number) =>
    fetchJson<ForecastResponse>(`/${domain}/forecasts/${clusterId}`),
  searchSimilar: (domain: DomainId, file: File, topK = 6) => {
    const body = new FormData();
    body.append("file", file);
    return fetchJson<SearchResponse>(`/${domain}/search?top_k=${topK}`, {
      method: "POST",
      body,
    });
  },
  searchByUrl: (domain: DomainId, imageUrl: string, topK = 6) =>
    fetchJson<SearchResponse>(`/${domain}/search-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_url: imageUrl, top_k: topK }),
    }),
};
