'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import GamesGrid from './components/home/GamesGrid';
import { Game } from '@prisma/client/edge';
import Link from 'next/link';
import styles from './page.module.css';

export default function Home() {
    const [searchedGame, setSearchedGame] = useState("");
    const [games, setGames] = useState<Game[]>([]);
    const [focusedIndex, setFocusedIndex] = useState(-1);
    const searchWrapperRef = useRef<HTMLDivElement>(null);
    const router = useRouter();

    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        setSearchedGame(e.target.value);
        setFocusedIndex(-1);
    }

    useEffect(() => {
        const abortController = new AbortController();

        if (!searchedGame.trim()) {
            setGames([]);
            return;
        }

        const timer = setTimeout(async () => {
            try {
                const response = await fetch(`/api/game/byName?name=${encodeURIComponent(searchedGame)}`, {
                    signal: abortController.signal
                });
                const data = await response.json();
                setGames(data.game);
            } catch (err) {
                if (err instanceof Error && err.name === 'AbortError') return;
                console.error("Error fetching games:", err);
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            abortController.abort();
        };
    }, [searchedGame]);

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

    const highlightMatch = (text: string, query: string) => {
        if (!query.trim()) return text;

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
    <div className={styles.homePage}>
      <main className={styles.main}>
        <h1>Steamless</h1>
        <p className={styles.subtitle}>Discover your next adventure.</p>

        <div className={styles.searchWrapper} ref={searchWrapperRef}>
          <div className={styles.searchInputContainer}>
            <svg
              className={styles.searchIcon}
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
            <ul id="search-results" role="listbox" className={styles.searchResults}>
              {games.map((value, index) => (
                <li
                  key={value.id}
                  id={`search-result-${index}`}
                  role="option"
                  aria-selected={index === focusedIndex}
                  className={`${styles.searchResultItem}${index === focusedIndex ? ` ${styles.searchResultFocused}` : ''}`}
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
