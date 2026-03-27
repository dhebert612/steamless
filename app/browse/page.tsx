'use client';

import { useState, useEffect } from 'react';
import Filter, { FilterOptions } from '@/app/components/browse/Filter';
import Sort from '@/app/components/browse/Sort';
import GameCard from '@/app/components/browse/GameCard';
import { useCurrencyRatesWithRates } from '@/app/hooks/useCurrencyRates';
import styles from './page.module.css';

interface Game {
  id: number;
  name: string;
  price: number;
  priceFormatted?: string;
  releaseDate: string;
  developers: string;
  publisher: string;
  genres: string;
}

export default function Browse() {
  const { cc, rates } = useCurrencyRatesWithRates();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('relevance');
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [currency, setCurrency] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterOptions>({
    genres: [],
    priceRange: undefined,
    tags: [],
  });
  const pageSize = 12;

  // Read currency cookie on mount
  useEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)currency=([^;]+)/);
    setCurrency(match ? decodeURIComponent(match[1]) : 'us');
  }, []);

  // Re-fetch when currency changes via the selector
  useEffect(() => {
    const handler = (e: Event) => setCurrency((e as CustomEvent<string>).detail);
    window.addEventListener('steamless:currency', handler);
    return () => window.removeEventListener('steamless:currency', handler);
  }, []);

  useEffect(() => {
    if (currency === null) return;

    async function fetchGames() {
      setLoading(true);
      setError(null);
      try {
         const params = new URLSearchParams({
           page: String(page),
           pageSize: String(pageSize),
           searchQuery,
           sortBy,
           genres: JSON.stringify(filters.genres),
           tags: JSON.stringify(filters.tags),
           currency: cc,
         });
         if (filters.priceRange) {
           params.set('priceMin', String(filters.priceRange.min));
           params.set('priceMax', String(filters.priceRange.max));
         }
         const uri = `/api/game?${params.toString()}`;
        const res = await fetch(uri);

        if (!res.ok) {
          throw new Error('Failed to fetch games');
        }
        const data = await res.json();
        setGames(data.games || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'An error occurred');
      } finally {
        setLoading(false);
      }
    }

    fetchGames();
  }, [cc, filters.genres, filters.priceRange, filters.tags, page, searchQuery, sortBy]);

  const onFilterChange = (newFilters: FilterOptions) => {
    setFilters(newFilters);
  };

  return (
    <div className={styles['browse-page']}>
      <div className={styles['search-bar']}>
        <input
          type="text"
          placeholder="Search..."
          aria-label="Search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className={styles['search-input']}
        />
      </div>

      <div className={styles['content-wrapper']}>
        <div className={styles['filter-section']}>
          <Filter onFilterChange={onFilterChange} currency={cc} rates={rates} />
        </div>

        <div className={styles['main-content']}>
          <div className={styles['sort-section']}>
            <Sort onSortChange={setSortBy} />
          </div>

          {error && <p className={styles['error-text']}>{error}</p>}

          <div className={styles['game-grid']}>
            {loading ? [...Array(12)].map((_, i) => (
              <div key={i} className={styles['skeleton-card']}>
                <div className={styles['skeleton-image']} />
                <div className={styles['skeleton-info']}>
                  <div className={styles['skeleton-name']} />
                  <div className={styles['skeleton-name-short']} />
                  <div className={styles['skeleton-price']} />
                </div>
              </div>
            )) : games.map((game) => (
              <GameCard
                key={game.id}
                id={game.id}
                name={game.name}
                price={Number(game.price)}
                priceFormatted={game.priceFormatted}
                searchQuery={searchQuery}
              />
            ))}
          </div>

          {!loading && games.length > 0 && (
            <div className={styles.pagination}>
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className={styles['page-button']}
              >
                Previous
              </button>
              <span className={styles['page-info']}>Page {page}</span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={games.length < pageSize}
                className={styles['page-button']}
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
