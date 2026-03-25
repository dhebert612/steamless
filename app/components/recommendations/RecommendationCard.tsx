"use client";

import Link from "next/link";
import styles from "./RecommendationCard.module.css";

interface RecommendationCardProps {
  gameId: number;
  gameName: string;
  matchPercent: number;
  price: number;
  reasons: string[];
  imageUrl: string;
}

export default function RecommendationCard({
  gameId,
  gameName,
  matchPercent,
  price,
  reasons,
  imageUrl,
}: RecommendationCardProps) {
  const badgeClass =
    matchPercent > 70
      ? styles["match-high"]
      : matchPercent > 40
        ? styles["match-medium"]
        : styles["match-low"];

  return (
    <div className={styles.card}>
      <div className={styles["image-wrapper"]}>
        <img src={imageUrl} alt={gameName} loading="lazy" />
        <span className={`${styles["match-badge"]} ${badgeClass}`}>
          {matchPercent}% Match
        </span>
      </div>
      <div className={styles["card-body"]}>
        <h3 className={styles["game-name"]}>
          <Link href={`/games/${gameId}`}>{gameName}</Link>
        </h3>
        <p className={styles.price}>
          {price === 0 ? "Free to Play" : `$${price.toFixed(2)}`}
        </p>
        {reasons.length > 0 && (
          <ul className={styles.reasons}>
            {reasons.map((reason) => (
              <li key={reason} className={styles.reason}>
                {reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
