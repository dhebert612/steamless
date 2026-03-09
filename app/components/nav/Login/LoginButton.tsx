"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./LoginButton.module.css";

interface User {
  userId: number;
  steamId?: string;
  username?: string;
  avatar?: string;
}

export function LoginButton() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        setUser(data.user ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.reload();
  };

  if (loading) {
    return <div className={styles.button} aria-hidden>Loading…</div>;
  }

  if (user) {
    return (
      <div className={styles.user}>
        <Link href="/profile" className={styles['profile-link']}>
          {user.avatar && (
            <Image
              src={user.avatar}
              alt=""
              width={32}
              height={32}
              className={styles.avatar}
              unoptimized
            />
          )}
          <span className={styles.username}>{user.username ?? "User"}</span>
        </Link>
        <button
          type="button"
          className={styles.logout}
          onClick={handleLogout}
          aria-label="Log out"
        >
          Log out
        </button>
      </div>
    );
  }

  return (
    <a
      href="/api/auth/steam"
      className={styles.button}
      rel="noopener noreferrer"
    >
      <svg
        className={styles['steam-icon']}
        viewBox="0 0 24 24"
        fill="currentColor"
        aria-hidden
      >
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
      </svg>
      Sign in through Steam
    </a>
  );
}
