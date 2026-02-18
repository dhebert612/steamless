import React from 'react';
import TopValueGameCard from './TopValueGameCard';
import TopReviewGameCard from './TopReviewGameCard';
import TrendingDiscountsGameCard from './TrendingDiscountsGameCard';
import styles from './GamesGrid.module.css';

export default function GamesGrid() {
  return (    
    <div className={styles.gamesGridContainer}>
      <div className={styles.gridSection}>
        <h2>Top Value This Week</h2>
          <div className={styles.gamesGrid}>
              <TopValueGameCard/>
          </div>        
      </div>      
      <div className={styles.gridSection}>
        <h2>Best Reviewed</h2>
          <div className={styles.gamesGrid}>
              <TopReviewGameCard/>
          </div>        
      </div> 
      <div className={styles.gridSection}>
        <h2>Trending Discounts</h2>
          <div className={styles.gamesGrid}>
              <TrendingDiscountsGameCard/>
          </div>        
      </div> 
    </div>
  );
}