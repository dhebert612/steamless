import type { NextRequest } from "next/server";

/**
 * Resolve the public base URL for redirects and callbacks.
 * In production behind a proxy, request.url can be localhost.
 * Uses APP_URL env var first, then X-Forwarded headers, then request.url.
 */
export function getBaseUrl(request: NextRequest): string {
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    return appUrl.replace(/\/$/, "");
  }
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const proto = forwardedProto?.split(",")[0].trim() === "https" ? "https" : "http";
  const forwardedHost = request.headers.get("x-forwarded-host");
  if (forwardedHost) {
    return `${proto}://${forwardedHost}`;
  }
  // Azure App Service sets x-forwarded-proto but may use host header instead of x-forwarded-host
  const host = request.headers.get("host");
  if (host && forwardedProto) {
    return `${proto}://${host}`;
  }
  const url = new URL(request.url);
  return url.origin;
}
