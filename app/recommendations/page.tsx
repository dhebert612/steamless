"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import RecommendationCard from "@/app/components/recommendations/RecommendationCard";
import NoSignalsPrompt from "@/app/components/recommendations/NoSignalsPrompt";
import styles from "./page.module.css";

interface Recommendation {
  gameId: number;
  gameName: string;
  score: number;
  matchPercent: number;
  reasons: string[];
  imageUrl: string;
  price: number;
}

interface Signals {
  hasSteam: boolean;
  hasQuiz: boolean;
  hasActivity: boolean;
}

export default function RecommendationsPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [signals, setSignals] = useState<Signals | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  useEffect(() => {
    const val = showHowItWorks ? "hidden" : "";
    document.body.style.overflow = val;
    document.documentElement.style.overflow = val;
    return () => {
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, [showHowItWorks]);

  useEffect(() => {
    fetch("/api/recommendations", { cache: "no-store" })
      .then((res) => {
        if (res.status === 401) throw new Error("Please log in to see recommendations");
        if (!res.ok) throw new Error("Failed to load recommendations");
        return res.json();
      })
      .then((data) => {
        setRecommendations(data.recommendations);
        setSignals(data.signals);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className={styles["page-wrapper"]}>
        <div className={styles["header-row"]}>
          <div>
            <h1 className={styles.heading}>Recommended For You</h1>
            <p className={styles.subheading}>Games picked based on your taste profile</p>
          </div>
        </div>
        <div className={styles["game-grid"]}>
          {[...Array(9)].map((_, i) => (
            <div key={i} className={styles["skeleton-card"]}>
              <div className={styles["skeleton-image"]} />
              <div className={styles["skeleton-body"]}>
                <div className={styles["skeleton-name"]} />
                <div className={styles["skeleton-price"]} />
                <div className={styles["skeleton-reason"]} style={{ width: "90%" }} />
                <div className={styles["skeleton-reason"]} style={{ width: "75%" }} />
                <div className={styles["skeleton-reason"]} style={{ width: "80%" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <div className={styles.error}>{error}</div>;
  }

  // No signals at all — show prompt to take quiz or link Steam
  if (recommendations.length === 0 && signals && !signals.hasSteam && !signals.hasQuiz && !signals.hasActivity) {
    return (
      <div className={styles["page-wrapper"]}>
        <NoSignalsPrompt hasSteam={signals.hasSteam} hasQuiz={signals.hasQuiz} />
      </div>
    );
  }

  return (
    <div className={styles["page-wrapper"]}>
      <div className={styles["header-row"]}>
        <div>
          <h1 className={styles.heading}>Recommended For You</h1>
          <p className={styles.subheading}>
            Games picked based on your taste profile
          </p>
        </div>
        <div className={styles["header-actions"]}>
          <Link href="/quiz" className={styles["quiz-button"]}>
            {signals?.hasQuiz ? "Retake Quiz" : "Take the Quiz"}
          </Link>
          <button
            type="button"
            className={styles["how-it-works-button"]}
            onClick={() => setShowHowItWorks(true)}
          >
            How It Works
          </button>
        </div>
      </div>

      {signals && (
        <div className={styles["signals-info"]}>
          <span className={`${styles["signal-badge"]} ${signals.hasSteam ? styles["signal-active"] : styles["signal-inactive"]}`}>
            Steam Library {signals.hasSteam ? "✓" : "—"}
          </span>
          <span className={`${styles["signal-badge"]} ${signals.hasQuiz ? styles["signal-active"] : styles["signal-inactive"]}`}>
            Taste Quiz {signals.hasQuiz ? "✓" : "—"}
          </span>
          <span className={`${styles["signal-badge"]} ${signals.hasActivity ? styles["signal-active"] : styles["signal-inactive"]}`}>
            Reviews & Reactions {signals.hasActivity ? "✓" : "—"}
          </span>
        </div>
      )}

      {recommendations.length > 0 ? (
        <div className={styles["game-grid"]}>
          {recommendations.map((rec) => (
            <RecommendationCard
              key={rec.gameId}
              gameId={rec.gameId}
              gameName={rec.gameName}
              matchPercent={rec.matchPercent}
              price={rec.price}
              reasons={rec.reasons}
              imageUrl={rec.imageUrl}
            />
          ))}
        </div>
      ) : (
        <div className={styles.empty}>
          <p>No matching games found. Try updating your preferences!</p>
        </div>
      )}

      {showHowItWorks && (
        <div className={styles["modal-overlay"]} onClick={() => setShowHowItWorks(false)}>
          <div className={styles["modal-box"]} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className={styles["modal-close"]}
              onClick={() => setShowHowItWorks(false)}
              aria-label="Close"
            >
              &times;
            </button>
            <h2 className={styles["modal-title"]}>How Recommendations Work</h2>
            <p className={styles["modal-text"]}>
              We build a taste profile from up to three signals, then score every game against it:
            </p>
            <ul className={styles["modal-list"]}>
              <li>
                <strong>Steam Library</strong> — Your playtime across genres is the strongest signal. More hours in RPGs means more RPG recommendations.
              </li>
              <li>
                <strong>Taste Quiz</strong> — The genres, price range, play style, and session length you pick directly shape your profile.
              </li>
              <li>
                <strong>Reviews &amp; Reactions</strong> — Positive reviews and reactions on games boost those genres; negative ones reduce them.
              </li>
            </ul>
            <p className={styles["modal-text"]}>
              When multiple signals are available they&apos;re blended with weighted averaging — Steam carries the most weight since it reflects what you actually play. Each game gets a match percentage based on how well it fits your combined profile.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
