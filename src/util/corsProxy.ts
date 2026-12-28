export function isLocalHost(hostname?: string): boolean {
  const host =
    hostname ?? (typeof window !== "undefined" ? window.location.hostname : "");
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

const DEPLOYED_CORS_PROXY =
  "https://odd-tooth-c1ce.waldemar-reusch.workers.dev?url=";

/**
 * Resolves a CORS-proxied URL for fetching Ravensburger GME files:
 * - Locally (`localhost` / `127.0.0.1`): uses the local Bun CORS proxy (`/cors-proxy?url=...`)
 * - Deployed (GitHub Pages): uses the Cloudflare Worker CORS proxy
 */
export function proxiedUrl(targetUrl: string, hostname?: string): string {
  const encoded = encodeURIComponent(targetUrl);
  if (isLocalHost(hostname)) {
    return `/cors-proxy?url=${encoded}`;
  }
  return `${DEPLOYED_CORS_PROXY}${encoded}`;
}
