"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { prefetchReportsPublic } from "@/lib/reports-prefetch";
import { LoginButton } from "./Login/LoginButton";
import { CurrencySelector } from "./CurrencySelector";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./Navbar.module.css";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/browse", label: "Browse" },
  { href: "/following", label: "Following" },
  { href: "/reports", label: "Reports" },
  { href: "/upcoming", label: "Upcoming" },
  { href: "/compare", label: "Compare" },
] as const;

export default function Navbar({
  currentCurrency,
}: {
  currentCurrency?: string;
}) {
  const [logoError, setLogoError] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = await res.json();
        setIsLoggedIn(!!data.user);
      } catch {
        setIsLoggedIn(false);
      }
    };
    checkAuth();
  }, []);

  const visibleLinks = navLinks.filter(
    (link) => link.href !== "/following" || isLoggedIn
  );

  return (
    <nav className={styles.nav}>
      <div className={styles.logo}>
        <Link href="/">
          {logoError ? (
            <div className={styles.logoPlaceholder}>Logo</div>
          ) : (
            <Image
              src="/steamless_logo.jpg"
              alt="Steamless Logo"
              width={50}
              height={50}
              onError={() => setLogoError(true)}
            />
          )}
        </Link>
      </div>

      <div className={styles.searchWrapper}>
        <svg
          className={styles.searchIcon}
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>
        <input
          type="text"
          placeholder="Search..."
          className={styles.search}
          aria-label="Search"
        />
      </div>

      <div className={styles.links}>
        {visibleLinks.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className={pathname === href || (href !== "/" && pathname.startsWith(href + "/")) ? styles.active : undefined}
            onMouseEnter={href === "/reports" ? () => prefetchReportsPublic() : undefined}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className={styles.auth}>
        <ThemeToggle />
        <CurrencySelector currentCurrency={currentCurrency} />
        <LoginButton />
      </div>
    </nav>
  );
}
