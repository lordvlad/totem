const ALLOWED_HOSTS: Record<string, true> = {
  "ravensburger.cloud": true,
  "service.ravensburger.de": true,
  "cdn.ravensburger.de": true,
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Expose-Headers": "Content-Length, Content-Type",
};

export async function handleCorsProxy(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const reqUrl = new URL(req.url);
  const target = reqUrl.searchParams.get("url");
  if (!target) {
    return new Response("Missing url parameter", {
      status: 400,
      headers: CORS_HEADERS,
    });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return new Response("Invalid url parameter", {
      status: 400,
      headers: CORS_HEADERS,
    });
  }

  if (
    parsed.protocol !== "https:" ||
    !Object.hasOwn(ALLOWED_HOSTS, parsed.hostname)
  ) {
    return new Response("Host not allowed", {
      status: 403,
      headers: CORS_HEADERS,
    });
  }

  const upstream = await fetch(parsed.toString(), {
    method: req.method === "HEAD" ? "HEAD" : "GET",
  });

  const headers = new Headers(CORS_HEADERS);
  const contentType = upstream.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const contentLength = upstream.headers.get("content-length");
  if (contentLength) headers.set("Content-Length", contentLength);

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
