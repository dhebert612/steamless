'use client';

import { useState } from 'react';
import styles from './UpcomingSort.module.css';

interface UpcomingSortProps {
  onSortChange?: (sortBy: string) => void;
}

export default function UpcomingSort({ onSortChange }: UpcomingSortProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedSort, setSelectedSort] = useState('Predicted 2-Week Peak (Highest)');

  const sortOptions = [
    { label: 'Release Date (Earliest)', value: 'release' },
    { label: 'Release Date (Latest)', value: 'release_latest' },
    { label: 'Predicted 2-Week Peak (Highest)', value: 'predicted2Week' },
    { label: 'Predicted 2-Month Avg (Highest)', value: 'predicted2Month' },
    { label: 'Price (Low to High)', value: 'price_asc' },
    { label: 'Price (High to Low)', value: 'price_desc' },
  ];

  const handleSortSelect = (option: typeof sortOptions[0]) => {
    setSelectedSort(option.label);
    setIsOpen(false);
    onSortChange?.(option.value);
  };

  return (
    <div className={styles['sort-container']}>
      <button
        className={styles['sort-button']}
        onClick={() => setIsOpen(!isOpen)}
      >
        sort: {selectedSort}
        <span className={styles.arrow}>{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className={styles['sort-dropdown']}>
          {sortOptions.map((option) => (
            <button
              key={option.value}
              className={`${styles['sort-option']} ${
                option.label === selectedSort ? styles.active : ''
              }`}
              onClick={() => handleSortSelect(option)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
