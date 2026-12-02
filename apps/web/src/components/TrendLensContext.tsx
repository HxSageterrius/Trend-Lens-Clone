"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { apiClient } from "@/lib/api";
import type {
  CatalogItem,
  ClusterTrend,
  DomainId,
  DomainInfo,
  ForecastResponse,
  HealthResponse,
  TrendsResponse,
} from "@/types/api";

interface TrendLensContextValue {
  domain: DomainId;
  setDomain: (next: DomainId) => void;
  buildHref: (path: string) => string;
  health: HealthResponse | null;
  domains: DomainInfo[];
  activeDomainInfo: DomainInfo | null;
  trends: TrendsResponse | null;
  clusters: ClusterTrend[];
  items: CatalogItem[];
  totalCatalogItems: number;
  selectedClusterId: number | null;
  setSelectedClusterId: (clusterId: number | null) => void;
  forecast: ForecastResponse | null;
  loadingData: boolean;
  loadingForecast: boolean;
  apiError: string | null;
  forecastError: string | null;
  drawerItem: CatalogItem | null;
  setDrawerItem: (item: CatalogItem | null) => void;
  refreshAll: () => void;
}

const TrendLensContext = createContext<TrendLensContextValue | null>(null);

export function TrendLensProvider({ children }: { children: React.ReactNode }) {
  const [domain, setDomainState] = useState<DomainId>("fashion");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [domains, setDomains] = useState<DomainInfo[]>([]);
  const [trends, setTrends] = useState<TrendsResponse | null>(null);
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [totalCatalogItems, setTotalCatalogItems] = useState(0);
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(null);
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [loadingForecast, setLoadingForecast] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [forecastError, setForecastError] = useState<string | null>(null);
  const [drawerItem, setDrawerItem] = useState<CatalogItem | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Sync domain from ?domain= query parameter on initial client load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const param = params.get("domain");
    if (param === "fashion" || param === "cars") {
      setDomainState(param);
    }
  }, []);

  const setDomain = useCallback((next: DomainId) => {
    setDomainState(next);
    const url = new URL(window.location.href);
    url.searchParams.set("domain", next);
    window.history.replaceState({}, "", url.toString());
  }, []);

  const buildHref = useCallback(
    (path: string) => `${path}?domain=${domain}`,
    [domain]
  );

  const refreshAll = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    void apiClient
      .getHealth()
      .then((res) => {
        if (active) setHealth(res);
      })
      .catch(() => {
        if (active) setHealth(null);
      });
    void apiClient
      .getDomains()
      .then((res) => {
        if (active) setDomains(res.domains);
      })
      .catch(() => {
        if (active) setDomains([]);
      });
    return () => {
      active = false;
    };
  }, [reloadNonce]);

  useEffect(() => {
    let active = true;
    setLoadingData(true);
    setApiError(null);
    setTrends(null);
    setItems([]);
    setTotalCatalogItems(0);
    setSelectedClusterId(null);
    setForecast(null);

    Promise.all([
      apiClient.getTrends(domain),
      apiClient.getCatalog(domain, { limit: 100, offset: 0 }),
    ])
      .then(([trendsRes, catalogRes]) => {
        if (!active) return;
        setTrends(trendsRes);
        setItems(catalogRes.items);
        setTotalCatalogItems(catalogRes.total);
        if (trendsRes.clusters.length > 0) {
          setSelectedClusterId(trendsRes.clusters[0].cluster_id);
        }
      })
      .catch((err) => {
        if (!active) return;
        setApiError(
          err instanceof Error
            ? err.message
            : "API offline — start FastAPI on :8000"
        );
      })
      .finally(() => {
        if (active) setLoadingData(false);
      });

    return () => {
      active = false;
    };
  }, [domain, reloadNonce]);

  useEffect(() => {
    if (selectedClusterId === null) {
      setForecast(null);
      setForecastError(null);
      return;
    }
    let active = true;
    setLoadingForecast(true);
    setForecastError(null);
    apiClient
      .getForecast(domain, selectedClusterId)
      .then((res) => {
        if (active) setForecast(res);
      })
      .catch((err) => {
        if (active) {
          setForecast(null);
          setForecastError(
            err instanceof Error ? err.message : "Forecast unavailable."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingForecast(false);
      });
    return () => {
      active = false;
    };
  }, [domain, selectedClusterId, reloadNonce]);

  const activeDomainInfo = useMemo(
    () => domains.find((d) => d.domain_id === domain) ?? null,
    [domains, domain]
  );

  const clusters = useMemo(() => trends?.clusters ?? [], [trends]);

  const value = useMemo<TrendLensContextValue>(
    () => ({
      domain,
      setDomain,
      buildHref,
      health,
      domains,
      activeDomainInfo,
      trends,
      clusters,
      items,
      totalCatalogItems,
      selectedClusterId,
      setSelectedClusterId,
      forecast,
      loadingData,
      loadingForecast,
      apiError,
      forecastError,
      drawerItem,
      setDrawerItem,
      refreshAll,
    }),
    [
      domain,
      setDomain,
      buildHref,
      health,
      domains,
      activeDomainInfo,
      trends,
      clusters,
      items,
      totalCatalogItems,
      selectedClusterId,
      forecast,
      loadingData,
      loadingForecast,
      apiError,
      forecastError,
      drawerItem,
      refreshAll,
    ]
  );

  return (
    <TrendLensContext.Provider value={value}>
      {children}
    </TrendLensContext.Provider>
  );
}

export function useTrendLens(): TrendLensContextValue {
  const ctx = useContext(TrendLensContext);
  if (!ctx) {
    throw new Error("useTrendLens must be used inside TrendLensProvider");
  }
  return ctx;
}
