'use client';

import React from 'react';
import UpcomingGamesGrid from '@/app/components/upcoming/UpcomingGamesGrid';
import styles from './page.module.css';

/**
 * Upcoming games page — displays Steam releases in next 30 days with predictions.
 */
export default function UpcomingPage() {
  return (
    <div className={styles['upcoming-page']}>
      <div className={styles['content-wrapper']}>
        <UpcomingGamesGrid />
      </div>
    </div>
  );
}
