'use client';

import { useState } from 'react';
import styles from './Sort.module.css';

interface SortProps {
  onSortChange?: (sortBy: string) => void;
}

export default function Sort({ onSortChange }: SortProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedSort, setSelectedSort] = useState('Relevance');

  const sortOptions = [
    { label: 'Relevance', value: 'relevance' },
    { label: 'Name (A-Z)', value: 'name_asc' },
    { label: 'Name (Z-A)', value: 'name_desc' },
    { label: 'Price (Low to High)', value: 'price_asc' },
    { label: 'Price (High to Low)', value: 'price_desc' },
    { label: 'Release Date (Newest)', value: 'release_desc' },
    { label: 'Release Date (Oldest)', value: 'release_asc' },
    { label: 'Reviews (Highest)', value: 'reviews_desc' },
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
                selectedSort === option.label ? styles.selected : ''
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
