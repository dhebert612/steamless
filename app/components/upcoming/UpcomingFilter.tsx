'use client';

import { useState } from 'react';
import styles from './UpcomingFilter.module.css';

export interface UpcomingFilterOptions {
  genres?: string[];
  priceRange?: { min: number; max: number };
}

interface UpcomingFilterProps {
  onFilterChange?: (filters: UpcomingFilterOptions) => void;
}

const GENRES = [
  'Action',
  'Adventure',
  'Casual',
  'Indie',
  'Multiplayer',
  'RPG',
  'Simulation',
  'Sports',
  'Strategy',
];

const PRICE_TIERS = [
  { label: 'Free', min: 0, max: 0 },
  { label: 'Under $5', min: 0, max: 5 },
  { label: 'Under $20', min: 0, max: 20 },
  { label: 'Under $30', min: 0, max: 30 },
  { label: '$30–$60', min: 30, max: 60 },
];

/**
 * Filter sidebar for upcoming games.
 * Mimics the Browse page filter component.
 */
export default function UpcomingFilter({ onFilterChange }: UpcomingFilterProps) {
  const [genres, setGenres] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<{ min: number; max: number } | undefined>(undefined);

  const handleGenreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = e.target;
    const updatedGenres = checked
      ? [...genres, value]
      : genres.filter((g) => g !== value);
    setGenres(updatedGenres);
    onFilterChange?.({ genres: updatedGenres, priceRange });
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = e.target;
    let updatedPriceRange: { min: number; max: number } | undefined;

    if (checked) {
      const tier = PRICE_TIERS.find((t) => t.label === value);
      updatedPriceRange = tier ? { min: tier.min, max: tier.max } : undefined;
    } else {
      updatedPriceRange = undefined;
    }

    setPriceRange(updatedPriceRange);
    onFilterChange?.({ genres, priceRange: updatedPriceRange });
  };

  const handleReset = () => {
    setGenres([]);
    setPriceRange(undefined);
    onFilterChange?.({ genres: [], priceRange: undefined });
  };

  return (
    <div className={styles['filter-container']}>
      <div className={styles['filter-header']}>
        <h3>Filter</h3>
      </div>

      <div className={styles['filter-middle']}>
        {/* Genre Filter (left half) */}
        <div className={styles['filter-half']}>
          <div className={styles['filter-section']}>
            <h4 className={styles['section-title']}>Genre:</h4>
            <div className={styles['checkbox-group']}>
              {GENRES.map((genre) => (
                <label key={genre} className={styles['checkbox-label']}>
                  <input
                    type="checkbox"
                    value={genre}
                    checked={genres.includes(genre)}
                    onChange={handleGenreChange}
                  />
                  <span>{genre}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Price Filter (right half) */}
        <div className={styles['filter-half']}>
          <div className={styles['filter-section']}>
            <h4 className={styles['section-title']}>Price:</h4>
            <div className={styles['checkbox-group']}>
              {PRICE_TIERS.map((tier) => (
                <label key={tier.label} className={styles['checkbox-label']}>
                  <input
                    type="checkbox"
                    value={tier.label}
                    checked={priceRange?.min === tier.min && priceRange?.max === tier.max}
                    onChange={handlePriceChange}
                  />
                  <span>{tier.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <button className={styles['clear-button']} onClick={handleReset}>
        Clear Filters
      </button>
    </div>
  );
}
