"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { DomainSwitcher } from "@/components/DomainSwitcher";
import {
  BellIcon,
  BrandLogoIcon,
  CameraIcon,
  ChatBubbleIcon,
  ExploreIcon,
  GuideIcon,
  HomeIcon,
  LightbulbIcon,
  ReportsIcon,
  SearchIcon,
  SettingsIcon,
  SidebarToggleIcon,
  SparkleIcon,
  TrendUpIcon,
} from "@/components/Icons";
import { ItemDetailDrawer } from "@/components/ItemDetailDrawer";
import { TrendChart } from "@/components/TrendChart";
import { AssistantPanel } from "@/features/assistant/AssistantPanel";
import { ExplorePanel } from "@/features/explore/ExplorePanel";
import { LensScanCard } from "@/features/lens-scan/LensScanCard";
import { ReportsPanel } from "@/features/reports/ReportsPanel";
import { SettingsPanel } from "@/features/settings/SettingsPanel";
import { apiClient } from "@/lib/api";
import type {
  DomainId,
  DomainInfo,
  ForecastPoint,
  HealthResponse,
  VisualCluster,
  VisualItem,
} from "@/types/api";

type NavSection =
  | "home"
  | "explore"
  | "lens-scan"
  | "trends"
  | "assistant"
  | "reports"
  | "guide"
  | "settings";

const VALID_SECTIONS: readonly NavSection[] = [
  "home",
  "explore",
  "lens-scan",
  "trends",
  "assistant",
  "reports",
  "guide",
  "settings",
];

const NAV_ITEMS: {
  id: NavSection;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "home", label: "Home", Icon: HomeIcon },
  { id: "explore", label: "Explore", Icon: ExploreIcon },
  { id: "lens-scan", label: "Lens Scan", Icon: CameraIcon },
  { id: "trends", label: "Trends", Icon: TrendUpIcon },
  { id: "assistant", label: "AI Assistant", Icon: SparkleIcon },
  { id: "reports", label: "Reports", Icon: ReportsIcon },
  { id: "guide", label: "Feature Guide", Icon: GuideIcon },
  { id: "settings", label: "Settings", Icon: SettingsIcon },
];

const PREVIEW_FORECAST: Record<DomainId, ForecastPoint[]> = {
  fashion: [
    { ds: "2021-01-01", actual_y: 20, yhat: 20, yhat_lower: 18, yhat_upper: 22, is_forecast: false },
    { ds: "2022-01-01", actual_y: 21, yhat: 21, yhat_lower: 19, yhat_upper: 23, is_forecast: false },
    { ds: "2023-01-01", actual_y: 26, yhat: 26, yhat_lower: 24, yhat_upper: 28, is_forecast: false },
    { ds: "2024-01-01", actual_y: 31, yhat: 31, yhat_lower: 29, yhat_upper: 33, is_forecast: false },
    { ds: "2025-01-01", actual_y: null, yhat: 36, yhat_lower: 31, yhat_upper: 42, is_forecast: true },
    { ds: "2026-01-01", actual_y: null, yhat: 41, yhat_lower: 33, yhat_upper: 50, is_forecast: true },
    { ds: "2027-01-01", actual_y: null, yhat: 48, yhat_lower: 36, yhat_upper: 60, is_forecast: true },
  ],
  automobiles: [
    { ds: "2021-01-01", actual_y: 16, yhat: 16, yhat_lower: 14, yhat_upper: 18, is_forecast: false },
    { ds: "2022-01-01", actual_y: 20, yhat: 20, yhat_lower: 18, yhat_upper: 22, is_forecast: false },
    { ds: "2023-01-01", actual_y: 26, yhat: 26, yhat_lower: 24, yhat_upper: 28, is_forecast: false },
    { ds: "2024-01-01", actual_y: 33, yhat: 33, yhat_lower: 30, yhat_upper: 35, is_forecast: false },
    { ds: "2025-01-01", actual_y: null, yhat: 39, yhat_lower: 33, yhat_upper: 45, is_forecast: true },
    { ds: "2026-01-01", actual_y: null, yhat: 46, yhat_lower: 38, yhat_upper: 55, is_forecast: true },
    { ds: "2027-01-01", actual_y: null, yhat: 54, yhat_lower: 42, yhat_upper: 66, is_forecast: true },
  ],
};

const REVIEWS_STORAGE_KEY = "trendlens_reviews_v1";
const SIDEBAR_STORAGE_KEY = "trendlens_sidebar_collapsed_v1";

export default function HomePage() {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [section, setSection] = useState<NavSection>("home");
  const [domain, setDomain] = useState<DomainId>("fashion");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [homePrompt, setHomePrompt] = useState("");
  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<string | null>(null);
  const [horizonFilter, setHorizonFilter] = useState("Last 5 Years");
  const [showNotifications, setShowNotifications] = useState(false);
  const [reviews, setReviews] = useState<{ rating: number; comment: string }[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [domains, setDomains] = useState<DomainInfo[]>([]);
  const [items, setItems] = useState<VisualItem[]>([]);
  const [clusters, setClusters] = useState<VisualCluster[]>([]);
  const [outliers, setOutliers] = useState<VisualItem[]>([]);
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(null);
  const [compareClusterId, setCompareClusterId] = useState<number | null>(null);
  const [forecastPoints, setForecastPoints] = useState<ForecastPoint[]>([]);
  const [comparePoints, setComparePoints] = useState<ForecastPoint[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [loadingDomainData, setLoadingDomainData] = useState(false);
  const [drawerItem, setDrawerItem] = useState<VisualItem | null>(null);
  const [autoScanItem, setAutoScanItem] = useState<VisualItem | null>(null);

  // Hydrate URL params and saved reviews on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as NavSection | null;
    const domainParam = params.get("domain") as DomainId | null;
    if (tabParam && VALID_SECTIONS.includes(tabParam)) {
      setSection(tabParam);
    }
    if (domainParam === "fashion" || domainParam === "automobiles") {
      setDomain(domainParam);
    }
    try {
      const saved = window.localStorage.getItem(REVIEWS_STORAGE_KEY);
      if (saved) setReviews(JSON.parse(saved) as { rating: number; comment: string }[]);
      const collapsed = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (collapsed === "true") setSidebarCollapsed(true);
    } catch {
      // Ignore storage errors
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setShowNotifications(false);
        setDrawerItem(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Sync URL query params when section or domain changes
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", section);
    url.searchParams.set("domain", domain);
    window.history.replaceState({}, "", url.toString());
  }, [section, domain]);

  useEffect(() => {
    void apiClient.getHealth().then(setHealth).catch(() => setHealth(null));
    void apiClient
      .getDomains()
      .then((res) => setDomains(res.domains))
      .catch(() => setDomains([]));
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingDomainData(true);
    setForecastPoints([]);
    setComparePoints([]);
    setSelectedClusterId(null);
    setCompareClusterId(null);

    Promise.allSettled([
      apiClient.getClusters(domain),
      apiClient.getOutliers(domain),
      apiClient.getItems(domain),
    ])
      .then(([clustersRes, outliersRes, itemsRes]) => {
        if (!active) return;
        const nextClusters =
          clustersRes.status === "fulfilled" ? clustersRes.value.clusters : [];
        const nextOutliers =
          outliersRes.status === "fulfilled" ? outliersRes.value.outliers : [];
        const nextItems =
          itemsRes.status === "fulfilled" ? itemsRes.value.items : [];
        setClusters(nextClusters);
        setOutliers(nextOutliers);
        setItems(nextItems);
        if (nextClusters.length > 0) {
          setSelectedClusterId(nextClusters[0].id);
        }
      })
      .finally(() => {
        if (active) setLoadingDomainData(false);
      });

    return () => {
      active = false;
    };
  }, [domain]);

  useEffect(() => {
    if (selectedClusterId === null) return;
    let active = true;
    apiClient
      .getForecast(domain, selectedClusterId)
      .then((res) => {
        if (active) setForecastPoints(res.points);
      })
      .catch(() => {
        if (active) setForecastPoints([]);
      });
    return () => {
      active = false;
    };
  }, [domain, selectedClusterId]);

  useEffect(() => {
    if (compareClusterId === null) {
      setComparePoints([]);
      return;
    }
    let active = true;
    apiClient
      .getForecast(domain, compareClusterId)
      .then((res) => {
        if (active) setComparePoints(res.points);
      })
      .catch(() => {
        if (active) setComparePoints([]);
      });
    return () => {
      active = false;
    };
  }, [domain, compareClusterId]);

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function showToast(msg: string) {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  }
  const activeDomainInfo = useMemo(
    () => domains.find((d) => d.domain_id === domain) ?? null,
    [domains, domain]
  );

  const globalSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { clusters: [], items: [] };
    return {
      clusters: clusters.filter((c) => c.label.toLowerCase().includes(q)).slice(0, 3),
      items: items
        .filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            Object.values(item.attributes).some(
              (v) => v !== null && String(v).toLowerCase().includes(q)
            )
        )
        .slice(0, 4),
    };
  }, [clusters, items, searchQuery]);

  const chartPoints = useMemo(() => {
    const base =
      forecastPoints.length > 0 ? forecastPoints : PREVIEW_FORECAST[domain];
    if (horizonFilter === "Last 3 Years" && base.length > 5) {
      return base.slice(-5);
    }
    return base;
  }, [forecastPoints, domain, horizonFilter]);
  const usingPreviewChart = forecastPoints.length === 0;

  const trendKpis = useMemo(() => {
    const observed = chartPoints.filter((p) => !p.is_forecast);
    const future = chartPoints.filter((p) => p.is_forecast);
    const latestObs = observed.length > 0 ? (observed[observed.length - 1].actual_y ?? observed[observed.length - 1].yhat) : 0;
    const peakYhat = future.length > 0 ? Math.max(...future.map((p) => p.yhat)) : latestObs;
    const growthPct = latestObs > 0 ? ((peakYhat - latestObs) / latestObs) * 100 : 0;
    return { latestObs, peakYhat, growthPct };
  }, [chartPoints]);

  function openAssistantWithPrompt(prompt: string) {
    setAssistantInitialPrompt(prompt);
    setSection("assistant");
  }

  function handleSaveReview(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewText.trim()) return;
    const next = [
      { rating: reviewRating, comment: reviewText.trim() },
      ...reviews,
    ];
    setReviews(next);
    setReviewText("");
    showToast("Feedback saved to Recent Reviews.");
    try {
      window.localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  const renderSidebarContent = (collapsed: boolean) => (
    <>
      <div>
        <div
          className={`flex items-center ${
            collapsed ? "justify-center" : "justify-between px-1.5"
          }`}
        >
          <div className="flex items-center gap-2.5">
            <BrandLogoIcon className="h-8 w-8 shrink-0" />
            {!collapsed && (
              <div>
                <p className="font-serif text-base font-bold leading-none text-neutral-950">
                  TrendLens
                </p>
                <p className="mt-0.5 text-[10px] font-medium text-neutral-500">
                  Visual Trend Intelligence
                </p>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200/90 bg-neutral-50 text-neutral-600 transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <SidebarToggleIcon className="h-4 w-4" collapsed={false} />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="mt-3 flex justify-center">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Expand sidebar"
              title="Expand sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-700 shadow-2xs transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <SidebarToggleIcon className="h-4 w-4" collapsed={true} />
            </button>
          </div>
        )}

        <nav className="mt-6 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                title={collapsed ? label : undefined}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                onClick={() => {
                  setSection(id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center ${
                  collapsed ? "justify-center px-2" : "gap-2.5 px-3"
                } rounded-xl py-2 text-left text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? "bg-[#FCE8B2] font-semibold text-neutral-950 shadow-2xs"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{label}</span>}
              </button>
            );
          })}
        </nav>

        {!collapsed ? (
          <div className="mt-6 px-0.5">
            <p className="mb-2 text-[11px] font-semibold text-neutral-500">
              Domain
            </p>
            <DomainSwitcher domain={domain} onChange={setDomain} compact />
          </div>
        ) : (
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() =>
                setDomain(domain === "fashion" ? "automobiles" : "fashion")
              }
              title={`Switch domain (current: ${domain})`}
              aria-label={`Switch domain from ${domain}`}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white hover:bg-neutral-800"
            >
              {domain === "fashion" ? "F" : "A"}
            </button>
          </div>
        )}
      </div>

      <div
        className={`mt-4 rounded-xl border border-neutral-200/80 bg-neutral-50/90 ${
          collapsed ? "flex justify-center p-2.5" : "p-3"
        }`}
        title={health ? "System Online" : "API Offline"}
      >
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              health?.status === "ok" || health?.status === "degraded"
                ? "bg-emerald-500"
                : "bg-neutral-400"
            }`}
          />
          {!collapsed && (
            <span className="text-xs font-semibold text-neutral-900">
              {health ? "System Online" : "API Offline"}
            </span>
          )}
        </div>
        {!collapsed && (
          <p className="mt-0.5 pl-4 text-[11px] text-neutral-500">
            {health?.database === "connected"
              ? "All systems operational"
              : health
                ? "Live API + Seeded Data"
                : "Start FastAPI on :8001"}
          </p>
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F6F8] text-neutral-900">
      {/* Sticky Retractable Sidebar */}
      <aside
        className={`sticky top-0 flex h-screen shrink-0 flex-col justify-between overflow-y-auto border-r border-neutral-200/80 bg-white py-5 transition-[width] duration-200 motion-reduce:transition-none ${
          sidebarCollapsed ? "w-16 px-2" : "w-52 px-3 lg:w-60 lg:px-4"
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-neutral-200/80 bg-white/95 px-4 py-3 backdrop-blur-xs sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? "Show menu" : "Hide menu"}
              title={sidebarCollapsed ? "Show menu" : "Hide menu"}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 shadow-2xs transition-all duration-150 hover:border-amber-400 hover:bg-amber-50/70 hover:text-neutral-950 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <SidebarToggleIcon className="h-4 w-4 shrink-0" collapsed={sidebarCollapsed} />
              <span>{sidebarCollapsed ? "Show menu" : "Hide menu"}</span>
            </button>

            <div className="relative min-w-0 flex-1 max-w-sm">
              <SearchIcon className="pointer-events-none absolute left-3.5 top-2.5 h-3.5 w-3.5 text-neutral-400" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search trends, brands, or styles... ( / )"
                aria-label="Search trends, brands, or styles"
                className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-4 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-200"
              />

              {searchOpen && searchQuery.trim() && (
                <div className="absolute left-0 right-0 z-30 mt-2 rounded-2xl border border-neutral-200 bg-white p-3 text-xs shadow-xl">
                  <div className="flex items-center justify-between pb-1.5">
                    <span className="text-[11px] font-semibold text-neutral-400">
                      Quick Results ({domain})
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearchOpen(false)}
                      className="text-[11px] text-neutral-400 hover:text-neutral-700"
                    >
                      Esc
                    </button>
                  </div>
                  {globalSearchResults.items.length === 0 &&
                  globalSearchResults.clusters.length === 0 ? (
                    <p className="py-2 text-neutral-500">
                      No matching items or clusters.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {globalSearchResults.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setDrawerItem(item);
                            setSearchOpen(false);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-amber-50/70"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.image_path}
                            alt={item.title}
                            className="h-8 w-8 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-semibold text-neutral-900">
                              {item.title}
                            </p>
                            <p className="text-[10px] text-neutral-500">
                              Item &middot; {item.external_id}
                            </p>
                          </div>
                        </button>
                      ))}
                      {globalSearchResults.clusters.map((cluster) => (
                        <button
                          key={cluster.id}
                          type="button"
                          onClick={() => {
                            setSelectedClusterId(cluster.id);
                            setSection("trends");
                            setSearchOpen(false);
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left hover:bg-neutral-100"
                        >
                          <span className="truncate font-medium text-neutral-800">
                            Cluster: {cluster.label}
                          </span>
                          <span className="text-[10px] font-semibold text-amber-700">
                            Forecast &rarr;
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <DomainSwitcher domain={domain} onChange={setDomain} />

            <button
              type="button"
              onClick={() => setSection("assistant")}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50 lg:inline-flex"
            >
              <SparkleIcon className="h-3.5 w-3.5 text-amber-400" />
              <span>AI Assistant</span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={showNotifications}
                onClick={() => setShowNotifications((v) => !v)}
                className="relative rounded-full p-2 text-neutral-600 hover:bg-neutral-100"
              >
                <BellIcon className="h-4 w-4" />
                <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
                  2
                </span>
              </button>
              {showNotifications && (
                <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-neutral-200 bg-white p-3 text-xs shadow-lg">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-neutral-900">
                      Notifications
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-[11px] text-neutral-400 hover:text-neutral-700"
                    >
                      Close
                    </button>
                  </div>
                  <ul className="mt-2 space-y-2 text-[11px] text-neutral-600">
                    <li className="rounded-lg bg-amber-50/70 p-2">
                      {clusters.length} {domain} visual clusters ready to
                      explore.
                    </li>
                    <li className="rounded-lg bg-neutral-50 p-2">
                      Lens Scan Cosine similarity search is active.
                    </li>
                  </ul>
                </div>
              )}
            </div>

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
              HK
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-5 lg:p-6">
          {section === "home" && (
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
                      Explore emerging trends in fashion and automobiles using
                      AI-powered visual analysis.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSection("explore")}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#F5B82E] px-5 py-2 text-xs font-semibold text-neutral-950 shadow-2xs transition-colors hover:bg-amber-300"
                      >
                        <TrendUpIcon className="h-3.5 w-3.5" />
                        <span>Explore trends &rarr;</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection("lens-scan")}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
                      >
                        <CameraIcon className="h-3.5 w-3.5" />
                        <span>Scan an image</span>
                      </button>
                    </div>
                  </div>

                  <div className="relative h-48 sm:col-span-5 sm:h-full sm:min-h-[230px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/hero-banner.jpg"
                      alt="Fashion and automobile visual trends"
                      className="h-full w-full object-cover object-center"
                    />
                    <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[#EEF0F4] to-transparent" />
                  </div>
                </div>
              </section>

              {/* 3-Step Onboarding Strip */}
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200/80 bg-white px-5 py-3.5 text-xs shadow-xs">
                <span className="font-semibold text-neutral-900">
                  Start here:
                </span>
                <div className="flex flex-1 flex-wrap items-center justify-around gap-3 text-neutral-600">
                  <span className="inline-flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                      1
                    </span>
                    Choose a category (Fashion or Automobiles)
                  </span>
                  <span className="text-neutral-300">&rarr;</span>
                  <span className="inline-flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                      2
                    </span>
                    Upload a photo
                  </span>
                  <span className="text-neutral-300">&rarr;</span>
                  <span className="inline-flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                      3
                    </span>
                    Explore similar visual trends
                  </span>
                </div>
              </section>

              {/* 3-Column Bento Grid */}
              <section className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-4">
                  <LensScanCard
                    domain={domain}
                    mode="compact"
                    onSelectMatchItem={setDrawerItem}
                  />
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TrendUpIcon className="h-4 w-4 text-neutral-700" />
                      <h2 className="text-base font-semibold text-neutral-900">
                        Trend Analysis
                      </h2>
                    </div>
                    <select
                      aria-label="Select forecast window"
                      value={horizonFilter}
                      onChange={(e) => setHorizonFilter(e.target.value)}
                      className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium text-neutral-700"
                    >
                      <option>Last 3 Years</option>
                      <option>Last 5 Years</option>
                    </select>
                  </div>
                  <TrendChart
                    points={chartPoints}
                    isSample={usingPreviewChart}
                  />
                </div>

                <div className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <LightbulbIcon className="h-4 w-4" />
                      <h2 className="text-base font-semibold text-neutral-900">
                        How TrendLens works
                      </h2>
                    </div>

                    <div className="mt-4 grid grid-cols-12 gap-3">
                      <ol className="col-span-8 space-y-3 text-xs">
                        <li className="flex gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                            1
                          </span>
                          <div>
                            <p className="font-semibold text-neutral-900">
                              Images
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              Collect real fashion &amp; car data
                            </p>
                          </div>
                        </li>
                        <li className="flex gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                            2
                          </span>
                          <div>
                            <p className="font-semibold text-neutral-900">
                              Visual features
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              Extract 512-dim embeddings with CLIP
                            </p>
                          </div>
                        </li>
                        <li className="flex gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                            3
                          </span>
                          <div>
                            <p className="font-semibold text-neutral-900">
                              Clusters
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              Group similar visual styles
                            </p>
                          </div>
                        </li>
                        <li className="flex gap-2">
                          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FCE8B2] text-[11px] font-bold text-amber-800">
                            4
                          </span>
                          <div>
                            <p className="font-semibold text-neutral-900">
                              Trend insights
                            </p>
                            <p className="text-[11px] text-neutral-500">
                              Discover and forecast trends
                            </p>
                          </div>
                        </li>
                      </ol>

                      <div className="col-span-4 flex flex-col gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/sample-coat.jpg"
                          alt="Fashion coat sample"
                          className="h-24 w-full rounded-xl border border-neutral-200 object-cover"
                        />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src="/images/sample-sedan.jpg"
                          alt="Automobile sedan sample"
                          className="h-20 w-full rounded-xl border border-neutral-200 object-cover"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection("guide")}
                    className="mt-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-neutral-800"
                  >
                    <span>Learn more &rarr;</span>
                  </button>
                </div>
              </section>

              {/* Bottom 2-Column Row: Inline AI Assistant + Recent Reviews */}
              <section className="grid gap-5 lg:grid-cols-12">
                <div className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs lg:col-span-7">
                  <div className="flex items-center gap-2">
                    <SparkleIcon className="h-4 w-4 text-amber-400" />
                    <div>
                      <h2 className="text-base font-semibold text-neutral-900">
                        AI Assistant
                      </h2>
                      <p className="text-[11px] text-neutral-500">
                        Ask anything about trends, clusters or forecasts.
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      "Explain this chart",
                      "Find similar styles",
                      "What's trending now?",
                    ].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => openAssistantWithPrompt(prompt)}
                        className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-[11px] font-medium text-neutral-700 hover:bg-amber-50"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!homePrompt.trim()) {
                        setSection("assistant");
                        return;
                      }
                      openAssistantWithPrompt(homePrompt);
                      setHomePrompt("");
                    }}
                    className="mt-3 flex items-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50"
                  >
                    <input
                      type="text"
                      value={homePrompt}
                      onChange={(e) => setHomePrompt(e.target.value)}
                      placeholder="Type your question..."
                      className="flex-1 bg-transparent px-3.5 py-2.5 text-xs text-neutral-900 placeholder:text-neutral-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Ask AI Assistant"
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
                        Recent Reviews
                      </h2>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className={`text-sm ${
                            star <= reviewRating
                              ? "text-amber-400"
                              : "text-neutral-300"
                          }`}
                          aria-label={`Rate ${star} stars`}
                        >
                          &#9733;
                        </button>
                      ))}
                    </div>
                  </div>

                  {reviews.length === 0 ? (
                    <div className="my-2 flex flex-col items-center py-2 text-center">
                      <p className="text-xs text-neutral-500">
                        No reviews yet &mdash; share feedback after using
                        TrendLens.
                      </p>
                    </div>
                  ) : (
                    <ul className="my-2 max-h-20 space-y-1.5 overflow-y-auto text-xs">
                      {reviews.map((r, i) => (
                        <li
                          key={i}
                          className="flex items-center justify-between rounded-lg bg-neutral-50 px-2.5 py-1.5"
                        >
                          <span className="truncate text-neutral-700">
                            {r.comment}
                          </span>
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
                      placeholder="Leave quick feedback..."
                      className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs focus:border-amber-400 focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-full bg-neutral-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-neutral-800"
                    >
                      Post
                    </button>
                  </form>
                </div>
              </section>

              {/* Trending Now Strip */}
              <section className="rounded-2xl border border-neutral-200/80 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-neutral-900">
                    Trending Now ({domain})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSection("explore")}
                    className="text-xs font-semibold text-neutral-600 hover:text-neutral-950"
                  >
                    View All &rarr;
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDrawerItem(item)}
                      className="group overflow-hidden rounded-xl border border-neutral-200/80 bg-neutral-50 text-left transition-all hover:border-amber-400 hover:shadow-xs"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-neutral-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image_path}
                          alt={item.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="bg-white p-2.5">
                        <p className="truncate text-xs font-semibold text-neutral-900">
                          {item.title}
                        </p>
                        <p className="text-[10px] capitalize text-neutral-500">
                          {item.is_outlier
                            ? "DBSCAN Outlier"
                            : `Cluster #${item.cluster_id ?? "—"}`}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {section === "explore" && (
            <ExplorePanel
              domainInfo={activeDomainInfo}
              items={items}
              clusters={clusters}
              outliers={outliers}
              selectedClusterId={selectedClusterId}
              onSelectCluster={(id) => {
                setSelectedClusterId(id);
                setSection("trends");
              }}
              onSelectItem={setDrawerItem}
              loading={loadingDomainData}
            />
          )}

          {section === "lens-scan" && (
            <LensScanCard
              domain={domain}
              mode="full"
              autoScanItem={autoScanItem}
              onClearAutoScan={() => setAutoScanItem(null)}
              onSelectMatchItem={setDrawerItem}
            />
          )}

          {section === "trends" && (
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-8">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-serif text-2xl font-bold text-neutral-950">
                      Trend Analysis
                    </h2>
                    <p className="text-xs text-neutral-500">
                      Discover how visual styles evolve over time.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-[11px]">
                      {["Last 3 Years", "Last 5 Years"].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => setHorizonFilter(h)}
                          className={`rounded-full px-2.5 py-1 font-medium ${
                            horizonFilter === h
                              ? "bg-neutral-900 text-white"
                              : "text-neutral-600"
                          }`}
                        >
                          {h === "Last 3 Years" ? "3Y" : "5Y"}
                        </button>
                      ))}
                    </div>
                    {clusters.length > 0 && (
                      <select
                        aria-label="Select visual cluster"
                        value={selectedClusterId ?? ""}
                        onChange={(e) =>
                          setSelectedClusterId(Number(e.target.value))
                        }
                        className="rounded-lg border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-800"
                      >
                        {clusters.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label} ({c.item_count})
                          </option>
                        ))}
                      </select>
                    )}
                    {clusters.length > 1 && (
                      <select
                        aria-label="Compare with cluster"
                        value={compareClusterId ?? ""}
                        onChange={(e) =>
                          setCompareClusterId(
                            e.target.value ? Number(e.target.value) : null
                          )
                        }
                        className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs font-medium text-neutral-700"
                      >
                        <option value="">Compare: None</option>
                        {clusters
                          .filter((c) => c.id !== selectedClusterId)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              vs. {c.label}
                            </option>
                          ))}
                      </select>
                    )}
                  </div>
                </div>

                <div className="mb-4 grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-3">
                    <p className="text-[11px] text-neutral-500">Latest Observed</p>
                    <p className="mt-0.5 text-lg font-bold text-neutral-900">
                      {trendKpis.latestObs.toFixed(1)}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-3">
                    <p className="text-[11px] text-neutral-500">Projected Peak</p>
                    <p className="mt-0.5 text-lg font-bold text-amber-600">
                      {trendKpis.peakYhat.toFixed(1)}%
                    </p>
                  </div>
                  <div className="rounded-xl border border-neutral-200/80 bg-neutral-50/70 p-3">
                    <p className="text-[11px] text-neutral-500">Forecast Growth</p>
                    <p className="mt-0.5 text-lg font-bold text-emerald-600">
                      +{trendKpis.growthPct.toFixed(1)}%
                    </p>
                  </div>
                </div>

                <TrendChart
                  points={chartPoints}
                  comparePoints={
                    horizonFilter === "Last 3 Years" && comparePoints.length > 5
                      ? comparePoints.slice(-5)
                      : comparePoints
                  }
                  compareLabel={
                    clusters.find((c) => c.id === compareClusterId)?.label
                  }
                  isSample={usingPreviewChart}
                />
              </div>

              <aside className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs lg:col-span-4">
                <div>
                  <h3 className="text-base font-semibold text-neutral-900">
                    Trend Summary
                  </h3>
                  <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                    <TrendUpIcon className="h-3.5 w-3.5" />
                    <span>Emerging Trend</span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-neutral-600">
                    {domain === "fashion"
                      ? "Fashion visual clusters show steady upward adoption across seasonal outerwear and minimalist footwear."
                      : "Automobile design clusters show accelerating interest in sculpted aerodynamic sedan profiles."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSection("reports")}
                  className="mt-6 w-full rounded-full border border-neutral-300 bg-white py-2 text-xs font-semibold text-neutral-800 transition-colors hover:bg-neutral-50"
                >
                  View Details &rarr;
                </button>
              </aside>
            </section>
          )}

          {section === "assistant" && (
            <AssistantPanel
              domain={domain}
              clusters={clusters}
              outliers={outliers}
              forecastPoints={chartPoints}
              initialPrompt={assistantInitialPrompt}
              onClearInitialPrompt={() => setAssistantInitialPrompt(null)}
              onNavigate={(target) => setSection(target)}
            />
          )}

          {section === "reports" && (
            <ReportsPanel
              domain={domain}
              clusters={clusters}
              outliers={outliers}
              forecastPoints={chartPoints}
            />
          )}

          {section === "guide" && (
            <section className="rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-xs">
              <h2 className="font-serif text-2xl font-bold text-neutral-950">
                TrendLens 2.0 Pipeline Architecture
              </h2>
              <p className="mt-2 text-sm text-neutral-600">
                Both Fashion and Automobile domains share a single reusable ML
                and FastAPI core, with domain-specific metadata normalization
                isolated in backend adapters.
              </p>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-neutral-200 p-4">
                  <h3 className="text-sm font-semibold text-neutral-900">
                    1. Visual Embeddings (CLIP + PyTorch)
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600">
                    Extracts L2-normalized 512-dimensional embeddings for every
                    catalog image and uploaded Lens Scan query.
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 p-4">
                  <h3 className="text-sm font-semibold text-neutral-900">
                    2. Clustering &amp; Outliers (K-Means + DBSCAN)
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600">
                    Groups recurring aesthetics via K-Means and surfaces
                    low-density emerging styles via DBSCAN.
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 p-4">
                  <h3 className="text-sm font-semibold text-neutral-900">
                    3. Image Retrieval (Cosine Similarity)
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600">
                    Ranks top-k visually similar items within the active domain
                    using dot-product similarity.
                  </p>
                </div>
                <div className="rounded-xl border border-neutral-200 p-4">
                  <h3 className="text-sm font-semibold text-neutral-900">
                    4. Time-Series Forecasting (Facebook Prophet)
                  </h3>
                  <p className="mt-1 text-xs text-neutral-600">
                    Models cluster adoption over time with seasonal decomposition
                    and uncertainty intervals.
                  </p>
                </div>
              </div>
            </section>
          )}

          {section === "settings" && (
            <SettingsPanel
              domain={domain}
              onChangeDomain={setDomain}
              health={health}
            />
          )}
        </main>
      </div>

      {/* Item Detail Slide-Over Drawer */}
      <ItemDetailDrawer
        item={drawerItem}
        onClose={() => setDrawerItem(null)}
        onFindSimilar={(item) => {
          setDrawerItem(null);
          setAutoScanItem(item);
          setSection("lens-scan");
        }}
        onViewForecast={(clusterId) => {
          setDrawerItem(null);
          setSelectedClusterId(clusterId);
          setSection("trends");
        }}
      />
      {/* Accessible Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
