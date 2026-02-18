
import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Game } from "@prisma/client";
import styles from './GamesGrid.module.css';

export default function TopReviewGameCard() {
  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    async function fetchGame() {
      try {
        const response = await fetch('/api/game/topReviewed');
        
        if (!response.ok) {
          throw new Error('Failed to fetch');
        }

        const data = await response.json();
        setGame(data.game);
      } catch (err) {
        console.error(err);
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    fetchGame();
  }, []);

  if (loading) {
    return <div className={styles.gameCard}>Loading...</div>;
  }

  if (error || !game) {
    return <div className={styles.gameCard}>Failed to load game</div>;
  }  


  return (
    <div className={styles.gameCard}>
      <Link href={`/games/${game.id}`}>
        <Image
          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${game?.id}/library_600x900.jpg`}
          alt={game.name}
          width={200}
          height={280}
        />
      </Link>      
    </div>
  );
}