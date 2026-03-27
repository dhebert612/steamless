import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import styles from './GameCard.module.css';

interface GameCardProps {
  id: number;
  name: string;
  price: number;
  priceFormatted?: string;
  badge?: string;
  badgeType?: 'default' | 'positive' | 'new' | 'budget';
  stat?: string;
}

export default function GameCard({ id, name, price, priceFormatted, badge, badgeType = 'default', stat }: GameCardProps) {
  const displayPrice = priceFormatted ?? (price === 0 ? 'Free' : `$${price.toFixed(2)}`);

  return (
    <Link href={`/games/${id}`} className={styles.card}>
      <div className={styles['image-wrapper']}>
        <Image
          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/library_600x900.jpg`}
          alt={name}
          width={460}
          height={215}
          className={styles.image}
          unoptimized
        />
        {badge && (
          <span className={`${styles.badge} ${styles[badgeType]}`}>
            {badge}
          </span>
        )}
      </div>
      <div className={styles.info}>
        <h3 className={styles.name}>{name}</h3>
        <div className={styles.meta}>
          <span className={styles.price}>{displayPrice}</span>
          {stat && <span className={styles.stat}>{stat}</span>}
        </div>
      </div>
    </Link>
  );
}
