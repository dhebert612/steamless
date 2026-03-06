'use client';

import Link from 'next/link';
import Image from 'next/image';
import styles from './GameCard.module.css';

interface GameCardProps {
  id: number;
  name: string;
  price?: number;
  priceFormatted?: string;
  currency?: string;
  searchQuery?: string;
}

export default function GameCard({ id, name, price, priceFormatted, searchQuery }: GameCardProps) {
  const displayPrice = priceFormatted ?? (price !== undefined
    ? price === 0
      ? 'Free'
      : `$${price.toFixed(2)}`
    : 'N/A');

  const imageUrl = `https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/library_600x900.jpg`;

  const renderHighlightedName = () => {
    if (!searchQuery || searchQuery.trim() === '') {
      return name;
    }

    const regex = new RegExp(`(${searchQuery})`, 'gi');
    const parts = name.split(regex);

    return parts.map((part, index) => {
      if (part.toLowerCase() === searchQuery.toLowerCase()) {
        return (
          <mark key={index} style={{ backgroundColor: 'yellow', fontWeight: 'bold' }}>
            {part}
          </mark>
        );
      }
      return part;
    });
  };

  return (
    <Link href={`/games/${id}`} className={styles.gameCard}>
      <div className={styles.imageContainer}>
        <Image 
          src={imageUrl} 
          alt={name}
          fill
          sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 20vw"
          className={styles.gameImage}
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div className={styles.placeholder}>
          <span>No Image</span>
        </div>
      </div>
      <div className={styles.gameInfo}>
        <h3 className={styles.gameName}>{renderHighlightedName()}</h3>
        <p className={styles.gamePrice}>{displayPrice}</p>
      </div>
    </Link>
  );
}
