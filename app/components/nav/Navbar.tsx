"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { prefetchReportsPublic } from "@/lib/reports-prefetch";
import { LoginButton } from "./Login/LoginButton";
import { CurrencySelector } from "./CurrencySelector";
import { ThemeToggle } from "./ThemeToggle";
import { useSessionUser } from "@/app/components/providers/SessionProvider";
import styles from "./Navbar.module.css";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/browse", label: "Browse" },
  { href: "/upcoming", label: "Upcoming" },
  { href: "/following", label: "Following", requiresAuth: true },
  { href: "/reports", label: "Reports" },
  { href: "/compare", label: "Compare", requiresAuth: true },
  { href: "/recommendations", label: "For You", requiresAuth: true },
] as const;

interface User {
  userId: number;
  steamId?: string;
  username?: string;
  avatar?: string;
}

export default function Navbar({
  currentCurrency,
}: {
  currentCurrency?: string;
}) {
  const [logoError, setLogoError] = useState(false);
  const { user } = useSessionUser();
  const pathname = usePathname();

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        setUser(data.user ?? null);
      });
  }, []);

  return (
    <nav className={styles.nav}>
      <div className={styles.logo}>
        <Link href="/">
          {logoError ? (
            <div className={styles['logo-placeholder']}>Logo</div>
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

      <div className={styles.links}>
        {navLinks
          .filter((link) => !('requiresAuth' in link && link.requiresAuth) || user)
          .map(({ href, label }) => (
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
