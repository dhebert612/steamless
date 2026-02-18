"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { LoginButton } from "./Login/LoginButton";
import { CurrencySelector } from "./CurrencySelector";
import styles from "./Navbar.module.css";

export default function Navbar({
  currentCurrency,
}: {
  currentCurrency?: string;
}) {
  const [logoError, setLogoError] = useState(false);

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

      <input
        type="text"
        placeholder="Search..."
        className={styles.search}
        aria-label="Search"
      />

      <div className={styles.links}>
        <Link href="/">Home</Link>
        <Link href="/browse">Browse</Link>
        <Link href="/reports">Reports</Link>
        <Link href="/upcoming">Upcoming</Link>
        <Link href="/compare">Compare</Link>
      </div>

      <div className={styles.auth}>
        <CurrencySelector currentCurrency={currentCurrency} />
        <LoginButton />
      </div>
    </nav>
  );
}
