'use client';

import React, { useEffect, useState, useRef } from 'react';
import UpcomingGameCard from './UpcomingGameCard';
import UpcomingFilter, { UpcomingFilterOptions } from './UpcomingFilter';
import UpcomingSort from './UpcomingSort';
import styles from './UpcomingGamesGrid.module.css';

interface UpcomingGame {
  appid: number;
  name: string;
  price: number;
  priceFormatted: string;
  releaseDate: string;
  descriptionRaw?: string;
  genres: string[];
  publisher?: string;
  developer?: string;
  predicted2WeekPeak: number;
  predicted2WeekLower: number;
  predicted2WeekUpper: number;
  predicted2MonthAvg: number;
  averagePlaytimeMinutes: number;
  medianPlaytimeMinutes: number;
  estimatedPlayerPeak: number;
  confidenceLevel: 'high' | 'medium' | 'low';
  imageUrl?: string;
}

type RawGenre = string | { name?: string | null };

interface RawUpcomingGame {
  appid?: number;
  id?: number;
  name?: string;
  price?: number;
  priceFormatted?: string;
  releaseDate?: string;
  released?: string;
  descriptionRaw?: string;
  genres?: RawGenre[];
  publisher?: string;
  developer?: string;
  predicted2WeekPeak?: number;
  predicted2WeekLower?: number;
  predicted2WeekUpper?: number;
  predicted2MonthAvg?: number;
  averagePlaytimeMinutes?: number;
  medianPlaytimeMinutes?: number;
  estimatedPlayerPeak?: number;
  confidenceLevel?: UpcomingGame['confidenceLevel'];
  imageUrl?: string;
  background_image?: string;
}

const parseReleaseDate = (value: string): number => {
  if (!value) return 0;
  const parts = value.split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts.map((part) => Number(part));
    if (
      Number.isFinite(year) &&
      Number.isFinite(month) &&
      Number.isFinite(day)
    ) {
      return Date.UTC(year, month - 1, day);
    }
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * Grid container that displays all upcoming games.
 * Fetches from /api/game/upcoming and displays filtered, sorted, paginated results.
 */
export default function UpcomingGamesGrid() {
  const [games, setGames] = useState<UpcomingGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedAppId, setExpandedAppId] = useState<number | null>(null);
  const [filters, setFilters] = useState<UpcomingFilterOptions>({});
  const [sortBy, setSortBy] = useState('predicted2Week');
  const [currentPage, setCurrentPage] = useState(1);
  const [hidePredictions, setHidePredictions] = useState<boolean | null>(null);
  const itemsPerPage = 12;
  const gridRef = useRef<HTMLDivElement>(null);
  const storageKey = 'upcoming-hide-predictions';
  const hidePredictionsValue = hidePredictions ?? false;

  // Filter games based on selected genres and price range
  const filterGames = (gamesToFilter: UpcomingGame[]): UpcomingGame[] => {
    return gamesToFilter.filter((game) => {
      // Genre filter
      if (filters.genres && filters.genres.length > 0) {
        const hasGenre = filters.genres.some((genre) =>
          game.genres.some((g) => g.toLowerCase().includes(genre.toLowerCase()))
        );
        if (!hasGenre) return false;
      }

      // Price range filter
      if (filters.priceRange) {
        if (game.price < filters.priceRange.min || game.price > filters.priceRange.max) {
          return false;
        }
      }

      return true;
    });
  };

  // Sort games based on selected sort option
  const sortGames = (gamesToSort: UpcomingGame[]): UpcomingGame[] => {
    const sorted = [...gamesToSort];

    switch (sortBy) {
      case 'release':
        return sorted.sort(
          (a, b) => parseReleaseDate(a.releaseDate) - parseReleaseDate(b.releaseDate)
        );
      case 'release_latest':
        return sorted.sort(
          (a, b) => parseReleaseDate(b.releaseDate) - parseReleaseDate(a.releaseDate)
        );
      case 'predicted2Week':
        return sorted.sort((a, b) => b.predicted2WeekPeak - a.predicted2WeekPeak);
      case 'predicted2Month':
        return sorted.sort((a, b) => b.predicted2MonthAvg - a.predicted2MonthAvg);
      case 'price_asc':
        return sorted.sort((a, b) => a.price - b.price);
      case 'price_desc':
        return sorted.sort((a, b) => b.price - a.price);
      default:
        return sorted;
    }
  };

  // Get paginated games
  const getPaginatedGames = (gamesToPaginate: UpcomingGame[]) => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return gamesToPaginate.slice(startIndex, endIndex);
  };

  // Apply all filters and sorting
  const filteredGames = filterGames(games);
  const sortedGames = sortGames(filteredGames);
  const paginatedGames = getPaginatedGames(sortedGames);
  const totalPages = Math.ceil(sortedGames.length / itemsPerPage);
  const startItem = sortedGames.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, sortedGames.length);

  useEffect(() => {
    const fetchGames = async () => {
      setLoading(true);
      setError(null);

      try {
        console.log('🎮 Fetching all upcoming games');
        const response = await fetch(`/api/game/upcoming`, { cache: 'no-store' });

        if (!response.ok) {
          throw new Error(`API error: ${response.status}`);
        }

        const data = await response.json();
        console.log(data);
        const rawGames = Array.isArray(data?.results)
          ? (data.results as RawUpcomingGame[])
          : [];
        console.log(`🎮 API returned ${rawGames.length} games`);

        const normalizeGenre = (genre: RawGenre): string => {
          if (typeof genre === 'string') return genre;
          return genre?.name ?? '';
        };

        const games: UpcomingGame[] = rawGames
          .map((game) => ({
            appid: game.appid || game.id || 0,
            name: game.name || 'Untitled',
            price: game.price || 0,
            priceFormatted: game.priceFormatted || 'Free',
            releaseDate: game.releaseDate || game.released || '',
            descriptionRaw: game.descriptionRaw || '',
            genres: (game.genres || []).map(normalizeGenre).filter(Boolean),
            publisher: game.publisher,
            developer: game.developer,
            predicted2WeekPeak: game.predicted2WeekPeak || 0,
            predicted2WeekLower: game.predicted2WeekLower || 0,
            predicted2WeekUpper: game.predicted2WeekUpper || 0,
            predicted2MonthAvg: game.predicted2MonthAvg || 0,
            averagePlaytimeMinutes: game.averagePlaytimeMinutes || 0,
            medianPlaytimeMinutes: game.medianPlaytimeMinutes || 0,
            estimatedPlayerPeak: game.estimatedPlayerPeak || 0,
            confidenceLevel: game.confidenceLevel || 'low',
            imageUrl: game.imageUrl || game.background_image,
          }));
        console.log(`Games`, games);
        setGames(games);
      } catch (err) {
        console.error('🎮 Error:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    fetchGames();
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(storageKey);
    setHidePredictions(stored === null ? true : stored === '1');
  }, []);

  useEffect(() => {
    if (hidePredictions === null) return;
    localStorage.setItem(storageKey, hidePredictions ? '1' : '0');
  }, [hidePredictions]);

  // Reset to first page when filters or sort changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filters, sortBy]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (gridRef.current && !gridRef.current.contains(e.target as Node)) {
        setExpandedAppId(null);
      }
    };

    if (expandedAppId) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [expandedAppId]);

  return (
    <div className={styles.container} ref={gridRef}>
      {expandedAppId && <div className={styles.backdrop} onClick={() => setExpandedAppId(null)} />}
      <aside className={styles['filter-section']}>
        <UpcomingFilter onFilterChange={setFilters} />
      </aside>
      <div className={styles['main-content']}>
        <div className={styles['sort-section']}>
          <span className={styles['result-count']}>
            {sortedGames.length > 0
              ? `${startItem}–${endItem} of ${sortedGames.length} game${sortedGames.length !== 1 ? 's' : ''}`
              : 'No games found'}
          </span>
          <div className={styles['sort-controls']}>
            <button
              type="button"
              className={styles['prediction-toggle']}
              aria-pressed={hidePredictionsValue}
              onClick={() => setHidePredictions((prev) => !(prev ?? false))}
            >
              {hidePredictionsValue ? 'Show predictions' : 'Hide predictions'}
            </button>
            <UpcomingSort onSortChange={setSortBy} />
          </div>
        </div>

        {loading && (
          <div className={styles['game-grid']}>
            {Array.from({ length: itemsPerPage }, (_, index) => (
              <div key={`skeleton-${index}`} className={styles['skeleton-card']}>
                <div className={styles['skeleton-image']} />
                <div className={styles['skeleton-body']}>
                  <div className={styles['skeleton-title']} />
                  <div className={styles['skeleton-line']} style={{ width: '65%' }} />
                  <div className={styles['skeleton-line']} style={{ width: '85%' }} />
                  <div className={styles['skeleton-line']} style={{ width: '55%' }} />
                </div>
              </div>
            ))}
          </div>
        )}
        {error && <p className={styles['error-text']}>Error: {error}</p>}

        {!loading && paginatedGames.length > 0 && (
          <div className={styles['game-grid']}>
            {paginatedGames.map((game) => (
              <UpcomingGameCard
                key={game.appid}
                appid={game.appid}
                name={game.name}
                releaseDate={game.releaseDate}
                descriptionRaw={game.descriptionRaw}
                predicted2WeekPeak={game.predicted2WeekPeak}
                predicted2WeekUpper={game.predicted2WeekUpper}
                averagePlaytimeMinutes={game.averagePlaytimeMinutes}
                medianPlaytimeMinutes={game.medianPlaytimeMinutes}
                estimatedPlayerPeak={game.estimatedPlayerPeak}
                confidenceLevel={game.confidenceLevel}
                imageUrl={game.imageUrl}
                publisher={game.publisher}
                developer={game.developer}
                genres={game.genres}
                hidePredictions={hidePredictionsValue}
                isExpanded={false}
                onExpandChange={setExpandedAppId}
              />
            ))}
          </div>
        )}

        {!loading && sortedGames.length === 0 && !error && (
          <p className={styles['no-results']}>No upcoming games found.</p>
        )}

        {!loading && sortedGames.length > 0 && totalPages > 1 && (
          <div className={styles.pagination}>
            <button
              className={styles['page-button']}
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
            >
              ← Previous
            </button>
            <span className={styles['page-info']}>
              Page {currentPage} of {totalPages}
            </span>
            <button
              className={styles['page-button']}
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages}
            >
              Next →
            </button>
          </div>
        )}
      </div>

      {expandedAppId && (
        <UpcomingGameCard
          key={`expanded-${expandedAppId}`}
          appid={expandedAppId}
          name={games.find((g) => g.appid === expandedAppId)?.name || ''}
          releaseDate={games.find((g) => g.appid === expandedAppId)?.releaseDate || ''}
          descriptionRaw={games.find((g) => g.appid === expandedAppId)?.descriptionRaw || ''}
          predicted2WeekPeak={games.find((g) => g.appid === expandedAppId)?.predicted2WeekPeak || 0}
          predicted2WeekUpper={games.find((g) => g.appid === expandedAppId)?.predicted2WeekUpper || 0}
          averagePlaytimeMinutes={games.find((g) => g.appid === expandedAppId)?.averagePlaytimeMinutes || 0}
          medianPlaytimeMinutes={games.find((g) => g.appid === expandedAppId)?.medianPlaytimeMinutes || 0}
          estimatedPlayerPeak={games.find((g) => g.appid === expandedAppId)?.estimatedPlayerPeak || 0}
          confidenceLevel={games.find((g) => g.appid === expandedAppId)?.confidenceLevel || 'low'}
          imageUrl={games.find((g) => g.appid === expandedAppId)?.imageUrl}
          publisher={games.find((g) => g.appid === expandedAppId)?.publisher}
          developer={games.find((g) => g.appid === expandedAppId)?.developer}
          genres={games.find((g) => g.appid === expandedAppId)?.genres || []}
          hidePredictions={hidePredictionsValue}
          isExpanded={true}
          onExpandChange={setExpandedAppId}
        />
      )}
    </div>
  );
}
