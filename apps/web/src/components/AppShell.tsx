"use client";

import { MotionConfig, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { DomainSwitcher } from "@/components/DomainSwitcher";
import {
  BellIcon,
  BrandLogoIcon,
  CameraIcon,
  ExploreIcon,
  GuideIcon,
  HomeIcon,
  ReportsIcon,
  SearchIcon,
  SettingsIcon,
  SidebarToggleIcon,
  SparkleIcon,
  TrendUpIcon,
} from "@/components/Icons";
import { ItemDetailDrawer } from "@/components/ItemDetailDrawer";
import { useTrendLens } from "@/components/TrendLensContext";
import { resolveApiMediaUrl } from "@/lib/config";

const SIDEBAR_STORAGE_KEY = "trendlens_sidebar_collapsed_v2";

const NAV_SECTIONS: {
  title: string;
  items: {
    href: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[];
}[] = [
  {
    title: "Discovery",
    items: [
      { href: "/", label: "Home", Icon: HomeIcon },
      { href: "/explore", label: "Explore", Icon: ExploreIcon },
      { href: "/lens-scan", label: "Lens Scan", Icon: CameraIcon },
    ],
  },
  {
    title: "Intelligence",
    items: [
      { href: "/trends", label: "Trends", Icon: TrendUpIcon },
      { href: "/assistant", label: "AI Assistant", Icon: SparkleIcon },
    ],
  },
  {
    title: "Workspace",
    items: [
      { href: "/reports", label: "Reports", Icon: ReportsIcon },
      { href: "/guide", label: "Feature Guide", Icon: GuideIcon },
      { href: "/settings", label: "Settings", Icon: SettingsIcon },
    ],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);

  const {
    domain,
    setDomain,
    buildHref,
    health,
    trends,
    clusters,
    items,
    apiError,
    drawerItem,
    setDrawerItem,
  } = useTrendLens();

  useEffect(() => {
    try {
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
        setMobileMenuOpen(false);
        setDrawerItem(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setDrawerItem]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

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

  const globalSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { clusters: [], items: [] };
    return {
      clusters: clusters
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 3),
      items: items
        .filter(
          (item) =>
            item.title.toLowerCase().includes(q) ||
            item.item_id.toLowerCase().includes(q) ||
            (item.category ?? "").toLowerCase().includes(q) ||
            (item.style ?? "").toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [clusters, items, searchQuery]);

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/trends" && pathname.startsWith("/clusters/")) return true;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-screen overflow-x-clip bg-[#F5F6F8] text-neutral-900">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-neutral-950/35 backdrop-blur-[1px] md:hidden"
        />
      )}

      {/* Responsive Sidebar (Off-canvas drawer on < md, sticky collapsible on md+) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col justify-between overflow-y-auto border-r border-neutral-200/80 bg-white py-5 transition-all duration-200 motion-reduce:transition-none md:sticky md:top-0 md:z-10 ${
          mobileMenuOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full md:translate-x-0 md:shadow-none"
        } ${
          sidebarCollapsed ? "w-64 px-4 md:w-16 md:px-2" : "w-64 px-4 md:w-56 lg:w-60"
        }`}
      >
        <div>
          <div
            className={`flex items-center ${
              sidebarCollapsed ? "justify-center" : "justify-between px-1.5"
            }`}
          >
            <Link
              href={buildHref("/")}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2.5"
            >
              <BrandLogoIcon className="h-8 w-8 shrink-0" />
              <div className={sidebarCollapsed ? "md:hidden" : ""}>
                <p className="font-serif text-base font-bold leading-none text-neutral-950">
                  TrendLens
                </p>
                <p className="mt-0.5 text-[10px] font-medium text-neutral-500">
                  Visual Trend Intelligence
                </p>
              </div>
            </Link>
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={toggleSidebar}
                aria-label="Collapse sidebar"
                title="Collapse sidebar"
                className="hidden h-7 w-7 items-center justify-center rounded-lg border border-neutral-200/90 bg-neutral-50 text-neutral-600 transition-colors hover:border-amber-400 hover:bg-amber-50 hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 md:inline-flex"
              >
                <SidebarToggleIcon className="h-4 w-4" collapsed={false} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close menu"
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 md:hidden"
            >
              &times;
            </button>
          </div>

          {sidebarCollapsed && (
            <div className="mt-3 hidden justify-center md:flex">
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

          <nav className="mt-5 space-y-4" aria-label="Primary navigation">
            {NAV_SECTIONS.map((section) => (
              <div key={section.title}>
                {!sidebarCollapsed && (
                  <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    {section.title}
                  </p>
                )}
                <div className="space-y-1">
                  {section.items.map(({ href, label, Icon }) => {
                    const active = isRouteActive(href);
                    return (
                      <Link
                        key={href}
                        href={buildHref(href)}
                        onClick={() => setMobileMenuOpen(false)}
                        title={sidebarCollapsed ? label : undefined}
                        aria-label={label}
                        aria-current={active ? "page" : undefined}
                        className={`relative flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          sidebarCollapsed ? "md:justify-center md:px-2" : ""
                        } ${
                          active
                            ? "font-semibold text-neutral-950"
                            : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="sidebar-active-pill"
                            transition={{ type: "spring", stiffness: 440, damping: 34 }}
                            className="absolute inset-0 rounded-xl bg-[#FCE8B2] shadow-2xs"
                          />
                        )}
                        <Icon className="relative z-10 h-4 w-4 shrink-0" />
                        <span className={`relative z-10 ${sidebarCollapsed ? "md:hidden" : ""}`}>
                          {label}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {!sidebarCollapsed ? (
            <div className="mt-6 px-0.5">
              <p className="mb-2 text-[11px] font-semibold text-neutral-500">
                Domain
              </p>
              <DomainSwitcher
                domain={domain}
                onChange={setDomain}
                compact
                layoutGroupId="domain-pill-sidebar"
              />
            </div>
          ) : (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setDomain(domain === "fashion" ? "cars" : "fashion")}
                title={`Switch domain (current: ${domain})`}
                aria-label={`Switch domain from ${domain}`}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-neutral-900 text-xs font-bold text-white hover:bg-neutral-800"
              >
                {domain === "fashion" ? "F" : "C"}
              </button>
            </div>
          )}
        </div>

        <div
          className={`mt-4 rounded-xl border border-neutral-200/80 bg-neutral-50/90 ${
            sidebarCollapsed ? "flex justify-center p-2.5" : "p-3"
          }`}
          title={health ? "System Online" : "API Offline"}
        >
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                health?.status === "ok"
                  ? "bg-emerald-500"
                  : health
                    ? "bg-amber-500"
                    : "bg-red-500"
              }`}
            />
            {!sidebarCollapsed && (
              <span className="text-xs font-semibold text-neutral-900">
                {health
                  ? health.status === "ok"
                    ? "System Online"
                    : "DB Unavailable"
                  : "API Offline"}
              </span>
            )}
          </div>
          {!sidebarCollapsed && (
            <p className="mt-0.5 pl-4 text-[11px] text-neutral-500">
              {health?.database === "connected"
                ? `PostgreSQL connected (${health.mode})`
                : health
                  ? "PostgreSQL unavailable"
                  : "Start FastAPI on :8000"}
            </p>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2.5 border-b border-neutral-200/80 bg-white/95 px-3 py-2.5 backdrop-blur-xs sm:px-5 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-700 shadow-2xs hover:border-amber-400 hover:bg-amber-50/70 md:hidden"
            >
              <SidebarToggleIcon className="h-4 w-4 shrink-0" collapsed={true} />
              <span className="sr-only sm:not-sr-only">Menu</span>
            </button>

            <button
              type="button"
              onClick={toggleSidebar}
              aria-label={sidebarCollapsed ? "Show menu" : "Hide menu"}
              title={sidebarCollapsed ? "Show menu" : "Hide menu"}
              className="hidden h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 shadow-2xs transition-all duration-150 hover:border-amber-400 hover:bg-amber-50/70 hover:text-neutral-950 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 md:inline-flex"
            >
              <SidebarToggleIcon
                className="h-4 w-4 shrink-0"
                collapsed={sidebarCollapsed}
              />
              <span className="hidden lg:inline">
                {sidebarCollapsed ? "Show menu" : "Hide menu"}
              </span>
            </button>

            <div className="relative min-w-0 max-w-sm flex-1">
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
                placeholder="Search trends, categories, or items... ( / )"
                aria-label="Search trends, categories, or items"
                className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-4 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-amber-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-200"
              />

              {searchOpen && searchQuery.trim() && (
                <div className="absolute left-0 right-0 z-30 mt-2 rounded-2xl border border-neutral-200 bg-white p-3 text-xs shadow-xl">
                  <div className="flex items-center justify-between pb-1.5">
                    <span className="text-[11px] font-semibold text-neutral-400">
                      Live Results ({domain})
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
                      No matching items or clusters loaded.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {globalSearchResults.items.map((item) => {
                        const imgSrc = resolveApiMediaUrl(item.image_url);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setDrawerItem(item);
                              setSearchOpen(false);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left hover:bg-amber-50/70"
                          >
                            {imgSrc && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={imgSrc}
                                alt={item.title}
                                className="h-8 w-8 rounded-lg object-cover"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold text-neutral-900">
                                {item.title}
                              </p>
                              <p className="text-[10px] text-neutral-500">
                                {item.item_id} &middot; {item.taken_on}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                      {globalSearchResults.clusters.map((cluster) => (
                        <button
                          key={cluster.cluster_id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            router.push(
                              buildHref(`/clusters/${cluster.cluster_id}`)
                            );
                          }}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left hover:bg-neutral-100"
                        >
                          <span className="truncate font-medium text-neutral-800">
                            {cluster.name} ({cluster.item_count} items)
                          </span>
                          <span className="text-[10px] font-semibold text-amber-700">
                            Detail &rarr;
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
            <DomainSwitcher
              domain={domain}
              onChange={setDomain}
              layoutGroupId="domain-pill-header"
            />

            <Link
              href={buildHref("/assistant")}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 text-xs font-medium text-neutral-800 transition-colors hover:bg-neutral-50 lg:inline-flex"
            >
              <SparkleIcon className="h-3.5 w-3.5 text-amber-400" />
              <span>AI Assistant</span>
            </Link>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-expanded={showNotifications}
                onClick={() => setShowNotifications((v) => !v)}
                className="relative rounded-full p-2 text-neutral-600 hover:bg-neutral-100"
              >
                <BellIcon className="h-4 w-4" />
                {trends && trends.total_images > 0 && (
                  <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-500 text-[9px] font-bold text-white">
                    {clusters.length}
                  </span>
                )}
              </button>
              {showNotifications && (
                <div className="absolute right-0 z-30 mt-2 w-72 rounded-2xl border border-neutral-200 bg-white p-3 text-xs shadow-lg">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-neutral-900">
                      Live Status ({domain})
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
                    {trends && trends.total_images > 0 ? (
                      <>
                        <li className="rounded-lg bg-amber-50/70 p-2">
                          {trends.total_images} images grouped into{" "}
                          {clusters.length} K-Means clusters.
                        </li>
                        <li className="rounded-lg bg-neutral-50 p-2">
                          DBSCAN outlier audit flagged{" "}
                          {trends.dbscan_noise_count} noise (-1) items.
                        </li>
                      </>
                    ) : (
                      <li className="rounded-lg bg-neutral-50 p-2">
                        {apiError ??
                          "No pipeline data loaded in PostgreSQL yet."}
                      </li>
                    )}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-xs font-semibold text-white">
              TL
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 p-4 sm:p-5 lg:p-6">
          {apiError && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <strong className="font-semibold">Live API Error:</strong>{" "}
              {apiError}. Ensure PostgreSQL is running, FastAPI is active on{" "}
              <code className="font-mono">:8000</code>, and{" "}
              <code className="font-mono">ml/run_pipeline.py</code> has
              populated the database.
            </div>
          )}

          {!apiError && trends && trends.total_images === 0 && (
            <div
              role="status"
              className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
            >
              <strong className="font-semibold">No data loaded:</strong>{" "}
              PostgreSQL has 0 images for <code className="font-mono">{domain}</code>. Run{" "}
              <code className="font-mono">ml/run_pipeline.py</code> to ingest and
              cluster the dataset.
            </div>
          )}

          {children}
        </main>
      </div>

      <ItemDetailDrawer
        item={drawerItem}
        buildHref={buildHref}
        onClose={() => setDrawerItem(null)}
      />
    </div>
    </MotionConfig>
  );
}
