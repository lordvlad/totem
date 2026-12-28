export function isLocalHost(hostname?: string): boolean {
  const host =
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : "");
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

/**
 * Resolves a CORS-proxied URL for fetching Ravensburger GME files:
 * - Locally (`localhost` / `127.0.0.1`): uses the local Bun CORS proxy (`/cors-proxy?url=...`)
 * - Deployed (GitHub Pages): uses Corsfix (`https://proxy.corsfix.com/?<url>`)
 */
export function proxiedUrl(targetUrl: string, hostname?: string): string {
  if (isLocalHost(hostname)) {
    return `/cors-proxy?url=${encodeURIComponent(targetUrl)}`;
  }
  return `https://proxy.corsfix.com/?${encodeURIComponent(targetUrl)}`;
}
