'use client';

/**
 * Home page — the app entry point.
 * Renders the hero search bar (game autocomplete) and the trending GamesGrid below it.
 * This is a client component because the search is fully interactive.
 */

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import GamesGrid from './components/home/GamesGrid';
import { SteamLoginErrorBanner } from './components/auth/SteamLoginErrorBanner';
import { Game } from '@prisma/client/edge';
import Link from 'next/link';
import styles from './page.module.css';

export default function Home() {
    const [searchedGame, setSearchedGame] = useState("");
    const [games, setGames] = useState<Game[]>([]);
    // Tracks which result is keyboard-focused (-1 = none)
    const [focusedIndex, setFocusedIndex] = useState(-1);
    // Used to detect clicks outside the dropdown so we can close it
    const searchWrapperRef = useRef<HTMLDivElement>(null);
    const router = useRouter();

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        setSearchedGame(e.target.value);
        // Reset keyboard focus whenever the query changes
        setFocusedIndex(-1);
        // Clear results immediately when the field is emptied — done here (in the
        // event handler) rather than inside the effect to avoid a synchronous
        // setState call inside an effect body, which triggers cascading renders.
        if (!e.target.value.trim()) setGames([]);
    }

    // Fetch matching games as the user types.
    // Two mechanisms work together here:
    //   1. Debounce (300ms) — avoids a request on every single keystroke
    //   2. AbortController — cancels any in-flight request if the query changes
    //      before the debounce fires, preventing stale results from landing
    useEffect(() => {
        // Empty query is already handled in handleChange — nothing to fetch
        if (!searchedGame.trim()) return;

        const abortController = new AbortController();

        const timer = setTimeout(async () => {
            try {
                const response = await fetch(`/api/game/byName?name=${encodeURIComponent(searchedGame)}`, {
                    signal: abortController.signal
                });
                const data = await response.json();
                setGames(data.game);
            } catch (err) {
                // AbortError is expected when the user types quickly — not a real error
                if (err instanceof Error && err.name === 'AbortError') return;
                console.error("Error fetching games:", err);
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            abortController.abort();
        };
    }, [searchedGame]);

    // Close the search dropdown when the user clicks anywhere outside the search wrapper
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
                setGames([]);
                setFocusedIndex(-1);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    /**
     * Wraps matched substrings in a highlighted <span>.
     * Special regex characters in the query are escaped so they're treated as literals
     * rather than regex operators (e.g. "C++" won't throw a syntax error).
     */
    const highlightMatch = (text: string, query: string) => {
        if (!query.trim()) return text;

        // Escape special regex chars so user input is always treated as a literal string
        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(${escaped})`, 'gi');
        const parts = text.split(regex);
        const lowerQuery = query.toLowerCase();

        return parts.map((part, index) =>
            part.toLowerCase() === lowerQuery ? (
                <span key={index} className={styles.highlight}>
                    {part}
                </span>
            ) : (
                part
            )
        );
    };

    /**
     * Keyboard navigation for the autocomplete listbox (ARIA combobox pattern).
     * ArrowDown/Up move focus through results, Enter navigates to the focused game,
     * Escape closes the dropdown.
     */
    function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setFocusedIndex(i => Math.min(i + 1, games.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setFocusedIndex(i => Math.max(i - 1, -1));
        } else if (e.key === 'Enter' && focusedIndex >= 0) {
            e.preventDefault();
            router.push(`/games/${games[focusedIndex].id}`);
        } else if (e.key === 'Escape') {
            setGames([]);
            setFocusedIndex(-1);
        }
    }

  return (
    <div className={styles['home-page']}>
      <main className={styles.main}>
        <Suspense fallback={null}>
          <SteamLoginErrorBanner />
        </Suspense>
        <h1>Steamless</h1>
        <p className={styles.subtitle}>Discover your next adventure.</p>

        <div className={styles['search-wrapper']} ref={searchWrapperRef}>
          <div className={styles['search-input-container']}>
            <svg
              className={styles['search-icon']}
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              placeholder="Search..."
              value={searchedGame}
              className={styles.search}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={games.length > 0}
              aria-controls="search-results"
              aria-activedescendant={focusedIndex >= 0 ? `search-result-${focusedIndex}` : undefined}
            />
          </div>

          {games.length > 0 && (
            <ul id="search-results" role="listbox" className={styles['search-results']}>
              {games.map((value, index) => (
                <li
                  key={value.id}
                  id={`search-result-${index}`}
                  role="option"
                  aria-selected={index === focusedIndex}
                  className={`${styles['search-result-item']}${index === focusedIndex ? ` ${styles['search-result-focused']}` : ''}`}
                >
                  <Link href={`/games/${value.id}`}>
                    {highlightMatch(value.name, searchedGame)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <GamesGrid />
      </main>
    </div>
  );
}
