"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const STORAGE_KEY = "steamless:geo-prompt-seen";

function reverseGeocode(lat: number, lon: number): Promise<{ countryCode: string } | null> {
  return fetch(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}`
  )
    .then((r) => r.json())
    .then((data: { countryCode?: string }) =>
      data?.countryCode ? { countryCode: data.countryCode } : null
    )
    .catch(() => null);
}

export function GeoLocationPopup() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(STORAGE_KEY)) return;

    const markSeen = () => {
      localStorage.setItem(STORAGE_KEY, "1");
    };

    const setCurrencyAndRefresh = async (currency: string) => {
      const res = await fetch("/api/currency", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currency }),
      });
      if (res.ok) {
        window.dispatchEvent(new CustomEvent("steamless:currency", { detail: currency }));
        markSeen();
        router.refresh();
      }
    };

    const tryIpThenUsd = async () => {
      try {
        const res = await fetch("/api/currency/geo");
        const data = await res.json();
        const currency = data?.currency;
        if (currency) {
          await setCurrencyAndRefresh(currency);
        } else {
          markSeen();
          router.refresh();
        }
      } catch {
        markSeen();
        router.refresh();
      }
    };

    if (!navigator.geolocation) {
      tryIpThenUsd();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const result = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        if (!result) {
          tryIpThenUsd();
          return;
        }
        const { countryCodeToCurrency } = await import("@/lib/country-currency");
        const cc = countryCodeToCurrency(result.countryCode);
        if (cc) {
          await setCurrencyAndRefresh(cc);
        } else {
          tryIpThenUsd();
        }
      },
      () => {
        tryIpThenUsd();
      },
      { timeout: 10000 }
    );
  }, [router]);

  return null;
}
