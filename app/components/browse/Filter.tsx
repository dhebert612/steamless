'use client';

import { useState } from 'react';
import styles from './Filter.module.css';
import { CC_TO_CURRENCY } from '@/lib/currency';

interface FilterProps {
  onFilterChange?: (filters: FilterOptions) => void;
  /** Steam region code (us, de, gb, etc.) for price labels */
  currency?: string;
  /** Exchange rates: units of each ISO currency per 1 USD */
  rates?: Record<string, number>;
}

export interface FilterOptions {
  genres?: string[];
  priceRange?: { min: number; max: number };
  tags?: string[];
}

/** Convert a USD amount to the selected currency and format it. */
function convertAndFormat(usdAmount: number, cc: string | undefined, rates?: Record<string, number>): string {
  const iso = cc ? CC_TO_CURRENCY[cc] : 'USD';
  const rate = (iso ? rates?.[iso] : undefined) ?? 1;
  const converted = Math.round(usdAmount * rate);
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: iso ?? 'USD',
      maximumFractionDigits: 0,
      currencyDisplay: 'narrowSymbol',
    }).format(converted);
  } catch {
    return `$${usdAmount}`;
  }
}

/** Get the converted numeric value (rounded) for a USD amount in the selected currency. */
function convertAmount(usdAmount: number, cc: string | undefined, rates?: Record<string, number>): number {
  const iso = cc ? CC_TO_CURRENCY[cc] : 'USD';
  const rate = (iso ? rates?.[iso] : undefined) ?? 1;
  return Math.round(usdAmount * rate);
}

export default function Filter({ onFilterChange, currency, rates }: FilterProps) {  
  const [genres, setGenres] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<{ min: number; max: number } | undefined>(undefined);
  const [tags, setTags] = useState<string[]>([]);

  const handleGenreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = e.target;
    const updatedGenres = checked
      ? [...genres, value]
      : genres.filter((g) => g !== value);
    setGenres(updatedGenres);
    onFilterChange?.({ genres: updatedGenres, priceRange, tags });
  };

  const c10 = convertAmount(10, currency, rates);
  const c20 = convertAmount(20, currency, rates);
  const c30 = convertAmount(30, currency, rates);

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    const priceMap: Record<string, { min: number; max: number } | undefined> = {
      nopricefilter: undefined,
      free: { min: 0, max: 0 },
      under10: { min: 0, max: c10 },
      under20: { min: 0, max: c20 },
      under30: { min: 0, max: c30 },
    };
    const updatedPriceRange = priceMap[value];
    setPriceRange(updatedPriceRange);
    onFilterChange?.({ genres, priceRange: updatedPriceRange, tags });
  };

  const handleTagChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = e.target;
    const updatedTags = checked
      ? [...tags, value]
      : tags.filter((t) => t !== value);
    setTags(updatedTags);
    onFilterChange?.({ genres, priceRange, tags: updatedTags });
  };

  const handleClearFilters = () => {
    setGenres([]);
    setPriceRange(undefined);
    setTags([]);
    onFilterChange?.({ genres: [], priceRange: undefined, tags: [] });
  };


  return (
    <aside className={styles['filter-container']}>
      <h3 className={styles['filter-title']}>Filter</h3>
      
      <div className={styles['filter-section']}>
        <h4>Genre</h4>
        <div className={styles['filter-options']}>
          <label>
            <input
              type="checkbox"
              name="genre"
              value="action"
              checked={genres.includes('action')}
              onChange={handleGenreChange}
            />
            Action
          </label>
          <label>
            <input
              type="checkbox"
              name="genre"
              value="adventure"
              checked={genres.includes('adventure')}
              onChange={handleGenreChange}
            />
            Adventure
          </label>
          <label>
            <input
              type="checkbox"
              name="genre"
              value="rpg"
              checked={genres.includes('rpg')}
              onChange={handleGenreChange}
            />
            RPG
          </label>
          <label>
            <input
              type="checkbox"
              name="genre"
              value="strategy"
              checked={genres.includes('strategy')}
              onChange={handleGenreChange}
            />
            Strategy
          </label>
          <label>
            <input
              type="checkbox"
              name="genre"
              value="indie"
              checked={genres.includes('indie')}
              onChange={handleGenreChange}
            />
            Indie
          </label>
        </div>
      </div>

      <div className={styles['filter-section']}>
        <h4>Price</h4>
        <div className={styles['filter-options']}>
          <label>
            <input
              type="radio"
              name="price"
              value="nopricefilter"
              checked={priceRange == null}
              onChange={handlePriceChange}
            />
            No price filter
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="free"
              checked={priceRange?.min === 0 && priceRange?.max === 0}
              onChange={handlePriceChange}
            />
            Free to Play
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="under10"
              checked={priceRange?.min === 0 && priceRange?.max === c10}
              onChange={handlePriceChange}
            />
            Under {convertAndFormat(10, currency, rates)}
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="under20"
              checked={priceRange?.min === 0 && priceRange?.max === c20}
              onChange={handlePriceChange}
            />
            Under {convertAndFormat(20, currency, rates)}
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="under30"
              checked={priceRange?.min === 0 && priceRange?.max === c30}
              onChange={handlePriceChange}
            />
            Under {convertAndFormat(30, currency, rates)}
          </label>
        </div>
      </div>

      <div className={styles['filter-section']}>
        <h4>Features</h4>
        <div className={styles['filter-options']}>
          <label>
            <input
              type="checkbox"
              name="features"
              value="singleplayer"
              checked={tags.includes('singleplayer')}
              onChange={handleTagChange}
            />
            Single Player
          </label>
          <label>
            <input
              type="checkbox"
              name="features"
              value="multiplayer"
              checked={tags.includes('multiplayer')}
              onChange={handleTagChange}
            />
            Multiplayer
          </label>
          <label>
            <input
              type="checkbox"
              name="features"
              value="coop"
              checked={tags.includes('coop')}
              onChange={handleTagChange}
            />
            Co-op
          </label>
          <label>
            <input
              type="checkbox"
              name="features"
              value="controller"
              checked={tags.includes('controller')}
              onChange={handleTagChange}
            />
            Controller Support
          </label>
        </div>
      </div>

      <button className={styles['clear-button']} onClick={handleClearFilters}>
        Clear Filters
      </button>
    </aside>
  );
}
