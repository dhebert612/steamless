"use client";

import { useEffect } from "react";
import { prefetchReportsPublic } from "@/lib/reports-prefetch";

/**
 * Prefetches Reports page chart data when the app loads, so it's ready
 * when the user navigates to /reports. Uses requestIdleCallback to avoid
 * blocking the initial page load.
 */
export function ReportsDataPrefetcher() {
  useEffect(() => {
    const schedule = () => {
      if (typeof requestIdleCallback !== "undefined") {
        requestIdleCallback(() => prefetchReportsPublic(), { timeout: 2000 });
      } else {
        setTimeout(() => prefetchReportsPublic(), 500);
      }
    };
    schedule();
  }, []);
  return null;
}
