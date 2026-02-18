'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import styles from './GamesGrid.module.css';

export default function TrendingDiscountsGameCard() {
  return (
    <div className={styles.gameCard}>
      <Link href={`/games/440`}>
        <Image
          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/440/library_600x900.jpg`}
          alt="Game"
          width={200}
          height={280}
        />
      </Link>      
    </div>
  );
}