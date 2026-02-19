import React from "react";
import styles from "./GamesGrid.module.css";

export function GameCardSkeleton() {
  return (
    <div className={styles.gameCard}>
      <div className={styles.skeletonImage} />
      <div className={styles.skeletonTitle} />
    </div>
  );
}
