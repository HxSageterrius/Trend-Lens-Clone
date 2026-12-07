export type DomainId = "fashion" | "cars";

export interface HealthResponse {
  status: "ok" | "degraded";
  mode: "live" | "mock";
  service: string;
  version: string;
  environment: string;
  database: "connected" | "unavailable";
}

export interface FilterSpec {
  key: string;
  label: string;
  value_type: string;
}

export interface DomainInfo {
  domain_id: DomainId;
  display_name: string;
  filters: FilterSpec[];
}

export interface DomainsResponse {
  domains: DomainInfo[];
}

export interface YearlyShare {
  year: number;
  share: number;
  label: string;
}

export interface ClusterTrend {
  cluster_id: number;
  name: string;
  item_count: number;
  exemplar_image_id: number | null;
  exemplar_url: string | null;
  silhouette_score: number | null;
  trajectory: string;
  yearly_shares: YearlyShare[];
}

export interface TrendsResponse {
  domain: DomainId;
  mode: string;
  total_images: number;
  dbscan_noise_count: number;
  provenance_note: string;
  clusters: ClusterTrend[];
}

export interface MonthlyHistoryPoint {
  ds: string;
  share: number;
}

export interface YearlyForecastPoint {
  year: number;
  yhat: number;
  lower: number;
  upper: number;
}

export interface ForecastResponse {
  domain: DomainId;
  cluster_id: number;
  cluster_name: string;
  engine: string;
  interval_level: string;
  holdout_mape: number | null;
  holdout_wape: number | null;
  trajectory: string;
  history: MonthlyHistoryPoint[];
  forecasts: YearlyForecastPoint[];
}

export interface SimilarityClusterMatch {
  cluster_id: number;
  name: string;
  similarity: number;
  item_count: number;
  exemplar_image_id: number | null;
  exemplar_url: string | null;
}

export interface SimilarityResponse {
  domain: DomainId;
  top_k: number;
  matches: SimilarityClusterMatch[];
}

export interface CatalogItem {
  id: number;
  item_id: string;
  domain: DomainId;
  path: string;
  image_url: string;
  taken_on: string;
  embed_index: number;
  title: string;
  category: string | null;
  style: string | null;
  cluster_id: number | null;
  dbscan_cluster_id: number | null;
  is_outlier: boolean;
  metadata: Record<string, unknown>;
}

export interface CatalogResponse {
  domain: DomainId;
  total: number;
  limit: number;
  offset: number;
  items: CatalogItem[];
}

export interface AssistantRequest {
  domain: DomainId;
  question: string;
  cluster_id?: number | null;
  previous_interaction_id?: string | null;
}

export interface AssistantResponse {
  domain: DomainId;
  model: string;
  answer: string;
  interaction_id: string;
  grounded_clusters: number;
  grounded_images: number;
  recommended_route: string | null;
}
