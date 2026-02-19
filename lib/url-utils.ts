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
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    const proto = forwardedProto === "https" ? "https" : "http";
    return `${proto}://${forwardedHost}`;
  }
  const url = new URL(request.url);
  return url.origin;
}
