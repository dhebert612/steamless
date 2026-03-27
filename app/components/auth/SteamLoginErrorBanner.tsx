"use client";

import { useCallback, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./SteamLoginErrorBanner.module.css";

const STEAM_PRIVACY_URL = "https://store.steampowered.com/account/preferences";

function messageForError(code: string | null): { title: string; body: string } | null {
  switch (code) {
    case "steam_profile_private":
      return {
        title: "Steam profile must be public",
        body: "Steamless needs a public Steam Community profile so we can load your friends list and game data via Valve’s Web API. In the Steam client: Steam → Settings → Privacy, set My basic profile details (or My profile) to Public, then try signing in again.",
      };
    case "steam_library_private":
      return {
        title: "Game details must be public",
        body: "Your profile is public, but your game library is still hidden from third-party sites. Under the same Privacy settings, set Game details to Public (not Friends Only or Private), then sign in again.",
      };
    case "auth_failed":
      return {
        title: "Sign-in failed",
        body: "Steam could not verify this sign-in. Close extra tabs, try again, or check that Steam is not blocking the request.",
      };
    default:
      return null;
  }
}

export function SteamLoginErrorBanner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const error = searchParams.get("error");
  const content = useMemo(() => messageForError(error), [error]);

  const dismiss = useCallback(() => {
    router.replace("/");
  }, [router]);

  if (!content) return null;

  return (
    <div className={styles.banner} role="alert">
      <strong>{content.title}</strong>
      <p style={{ margin: "0.5rem 0 0" }}>{content.body}</p>
      <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", opacity: 0.9 }}>
        <a href={STEAM_PRIVACY_URL} target="_blank" rel="noopener noreferrer">
          Open Steam account preferences (web)
        </a>
      </p>
      <button type="button" className={styles.dismiss} onClick={dismiss}>
        Dismiss
      </button>
    </div>
  );
}
