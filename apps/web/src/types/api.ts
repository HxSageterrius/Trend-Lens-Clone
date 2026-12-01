export type DomainId = "fashion" | "automobiles";

export interface HealthResponse {
  status: "ok" | "degraded";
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

export interface VisualItem {
  id: number;
  domain: DomainId;
  external_id: string;
  title: string;
  image_path: string;
  observed_date: string | null;
  cluster_id: number | null;
  is_outlier: boolean;
  attributes: Record<string, string | number | null>;
}

export interface SearchMatch {
  item: VisualItem;
  score: number;
}

export interface SearchResponse {
  domain: DomainId;
  top_k: number;
  matches: SearchMatch[];
}

export interface VisualCluster {
  id: number;
  domain: DomainId;
  cluster_index: number;
  label: string;
  item_count: number;
}

export interface ClustersResponse {
  domain: DomainId;
  clusters: VisualCluster[];
}

export interface OutliersResponse {
  domain: DomainId;
  outliers: VisualItem[];
}

export interface ItemsResponse {
  domain: DomainId;
  items: VisualItem[];
}

export interface ForecastPoint {
  ds: string;
  actual_y: number | null;
  yhat: number;
  yhat_lower: number;
  yhat_upper: number;
  is_forecast: boolean;
}

export interface ForecastResponse {
  domain: DomainId;
  cluster_id: number;
  points: ForecastPoint[];
}
