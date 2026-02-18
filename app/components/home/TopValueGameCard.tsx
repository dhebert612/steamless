'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import styles from './GamesGrid.module.css';

export default function TopValueGameCard() {
  return (
    <div className={styles.gameCard}>
      <Link href={`/games/1245620`}>
        <Image
          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/1245620/library_600x900.jpg`}
          alt="Game"
          width={200}
          height={280}
        />
      </Link>      
    </div>
  );
}