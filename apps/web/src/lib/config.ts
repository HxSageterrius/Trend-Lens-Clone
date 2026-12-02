/** Public client-side configuration loaded from NEXT_PUBLIC_* env vars. */
export const appConfig = {
  apiBaseUrl: (
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000"
  ).replace(/\/+$/, ""),
} as const;

/** Resolve an API-relative image path such as `/images/12` to a full URL. */
export function resolveApiMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${appConfig.apiBaseUrl}${normalized}`;
}
