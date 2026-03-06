'use client';

import React, { useEffect, useState } from 'react';
import GameCard from './GameCard';
import styles from './GamesGrid.module.css';

interface TrendingGame {
  id: number;
  name: string;
  price: number;
  priceFormatted?: string;
  releaseDate: string;
  reviewCount?: number;
  positiveReviews?: number;
  commentCount?: number;
}

interface TrendingData {
  mostActive: TrendingGame[];
  mostDiscussed: TrendingGame[];
  bestReviewed: TrendingGame[];
  newReleases: TrendingGame[];
  budgetPicks: TrendingGame[];
}

export default function GamesGrid() {
  const [data, setData] = useState<TrendingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [currency, setCurrency] = useState<string | null>(null);

  // Read currency cookie on mount
  useEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)currency=([^;]+)/);
    setCurrency(match ? decodeURIComponent(match[1]) : 'us');
  }, []);

  // Re-fetch when currency changes via the selector
  useEffect(() => {
    const handler = (e: Event) => setCurrency((e as CustomEvent<string>).detail);
    window.addEventListener('steamless:currency', handler);
    return () => window.removeEventListener('steamless:currency', handler);
  }, []);

  useEffect(() => {
    if (currency === null) return;

    async function fetchTrending() {
      try {
        const response = await fetch('/api/game/trending');
        if (!response.ok) throw new Error('Failed to fetch');
        const result = await response.json();
        setData(result);
      } catch (err) {
        console.error('Failed to fetch trending data:', err);
        setError(true);
      } finally {
        setLoading(false);
      }
    }

    fetchTrending();
  }, [currency]);

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading trending games...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>Failed to load trending games</div>
      </div>
    );
  }

  const sections = [
    {
      title: 'Best Reviewed',
      icon: '★',
      games: data.bestReviewed,
      getBadge: (g: TrendingGame) => g.positiveReviews ? `${g.positiveReviews} likes` : undefined,
      badgeType: 'positive' as const,
      getStat: (g: TrendingGame) => g.reviewCount ? `${g.reviewCount} reviews` : undefined
    },
    {
      title: 'Most Active',
      icon: '🔥',
      games: data.mostActive,
      badgeType: 'default' as const
    },
    {
      title: 'Most Discussed',
      icon: '💬',
      games: data.mostDiscussed,
      getBadge: (g: TrendingGame) => g.commentCount ? `${g.commentCount} comments` : undefined,
      badgeType: 'default' as const
    },
    {
      title: 'New Releases',
      icon: '✨',
      games: data.newReleases,
      getBadge: () => 'New',
      badgeType: 'new' as const,
      getStat: (g: TrendingGame) => new Date(g.releaseDate).toLocaleDateString()
    },
    {
      title: 'Budget Picks',
      icon: '💰',
      games: data.budgetPicks,
      getBadge: () => 'Deal',
      badgeType: 'budget' as const
    }
  ];

  return (
    <div className={styles.container}>
      {sections.map((section) => (
        section.games.length > 0 && (
          <section key={section.title} className={styles.section}>
            <h2 className={styles.sectionTitle}>
              <span className={styles.sectionIcon}>{section.icon}</span>
              {section.title}
            </h2>
            <div className={styles.grid}>
              {section.games.slice(0, 4).map((game) => (
                <GameCard
                  key={game.id}
                  id={game.id}
                  name={game.name}
                  price={game.price}
                  priceFormatted={game.priceFormatted}
                  badge={section.getBadge?.(game)}
                  badgeType={section.badgeType}
                  stat={section.getStat?.(game)}
                />
              ))}
            </div>
          </section>
        )
      ))}
    </div>
  );
}
