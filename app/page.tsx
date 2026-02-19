'use client';

import React, { useEffect, useState } from 'react';
import GamesGrid from './components/home/GamesGrid';
import { Game } from '@prisma/client/edge';
import Link from 'next/link';
import styles from './page.module.css';

export default function Home() {
    const [searchedGame, setSearchedGame] = useState("");
    const [games, setGames] = useState<Game[]>([]);
    function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
        setSearchedGame(e.target.value);
    }

    useEffect(() => {
        const abortController = new AbortController();

        const fetchGames = async () => {
            if (!searchedGame.trim()) {
                setGames([]);
                return;
            }

            try {
                const response = await fetch(`/api/game/byName?name=${searchedGame}`, {
                    signal: abortController.signal
                });
                const data = await response.json();
                setGames(data.game);
            } catch (err) {
              console.error("Error fetching games:", err);
            }
        };

        fetchGames();

        return () => abortController.abort();
    }, [searchedGame]);

    const highlightMatch = (text: string, query: string) => {
      if (!query.trim()) return text;
      
      const regex = new RegExp(`(${query})`, 'gi');
      const parts = text.split(regex);
      
      return parts.map((part, index) => 
        regex.test(part) ? (
          <span key={index} className={styles.highlight}>
            {part}
          </span>
        ) : (
          <span key={index}>{part}</span>
        )
      );
    };

  return (
    <div className={styles.homePage}>
      <main className={styles.main}>
        <h1>Steamless</h1>

        <div className={styles.searchWrapper}>
          <input
            type="text"
            placeholder="Search..."
            value={searchedGame}
            className={styles.search}
            onChange={handleChange}
          />
          
          {games.length > 0 && (
            <ul className={styles.searchResults}>
              {games.map((value, index) => (
                <Link key={index} href={`/games/${value.id}`}>
                  <li className={styles.searchResultItem}>
                    {highlightMatch(value.name, searchedGame)}
                  </li>
                </Link>
              ))}
            </ul>
          )}
        </div>
        
        <GamesGrid />
      </main>
    </div>
  );
}