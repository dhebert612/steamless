import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import styles from './GameCard.module.css';

interface GameCardProps {
  id: number;
  name: string;
  price: number;
  badge?: string;
  badgeType?: 'default' | 'positive' | 'new' | 'budget';
  stat?: string;
}

export default function GameCard({ id, name, price, badge, badgeType = 'default', stat }: GameCardProps) {
  const formatPrice = (price: number) => {
    if (price === 0) return 'Free';
    return `$${price.toFixed(2)}`;
  };

  return (
    <Link href={`/games/${id}`} className={styles.card}>
      <div className={styles.imageWrapper}>
        <Image
          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`}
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
          <span className={styles.price}>{formatPrice(price)}</span>
          {stat && <span className={styles.stat}>{stat}</span>}
        </div>
      </div>
    </Link>
  );
}
