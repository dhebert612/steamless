'use client';

import { useState } from 'react';
import styles from './Filter.module.css';

interface FilterProps {
  onFilterChange?: (filters: FilterOptions) => void;
}

export interface FilterOptions {
  genres?: string[];
  priceRange?: { min: number; max: number };
  tags?: string[];
}

export default function Filter({ onFilterChange }: FilterProps) {  
  const [genres, setGenres] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<{ min: number; max: number }>({ min: 0, max: 1000 });
  const [tags, setTags] = useState<string[]>([]);

  const handleGenreChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = e.target;
    const updatedGenres = checked
      ? [...genres, value]
      : genres.filter((g) => g !== value);
    setGenres(updatedGenres);
    onFilterChange?.({ genres: updatedGenres, priceRange, tags });
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    const priceMap: { [key: string]: { min: number; max: number } } = {
      free: { min: 0, max: 0 },
      under10: { min: 0, max: 10 },
      under20: { min: 0, max: 20 },
      under30: { min: 0, max: 30 },
    };
    const updatedPriceRange = priceMap[value] || { min: 0, max: 1000 };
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
    setPriceRange({ min: 0, max: 1000 });
    setTags([]);
    onFilterChange?.({ genres: [], priceRange: { min: 0, max: 1000 }, tags: [] });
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
              value="nopricefiltere"
              checked
              onChange={handlePriceChange}
            />
            No price filter
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="free"
              checked={priceRange.min === 0 && priceRange.max === 0}
              onChange={handlePriceChange}
            />
            Free to Play
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="under10"
              checked={priceRange.min === 0 && priceRange.max === 10}
              onChange={handlePriceChange}
            />
            Under $10
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="under20"
              checked={priceRange.min === 0 && priceRange.max === 20}
              onChange={handlePriceChange}
            />
            Under $20
          </label>
          <label>
            <input
              type="radio"
              name="price"
              value="under30"
              checked={priceRange.min === 0 && priceRange.max === 30}
              onChange={handlePriceChange}
            />
            Under $30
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
