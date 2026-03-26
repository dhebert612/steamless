"use client";

import { useState, useEffect } from "react";
import { prefetchReportsPublic, getReportsPublicCache } from "@/lib/reports-prefetch";
import PlaytimeByGenreChart from "@/app/components/compare/PlaytimeByGenreChart";
import GenreDistributionChart from "@/app/components/compare/GenreDistributionChart";
import ValueScoreChart from "@/app/components/compare/ValueScoreChart";
import type { GenrePlaytimeFull } from "@/lib/steamspy-genre";
import type { GenreCount } from "@/lib/crud";
import type { ValueScoreGame } from "@/lib/steamspy-top";
import styles from "./page.module.css";

type PlaytimeUnit = "minutes" | "hours" | "days";

export default function ReportsPage() {
  const [playtimeData, setPlaytimeData] = useState<GenrePlaytimeFull[]>(() =>
    (getReportsPublicCache()?.playtimeData as GenrePlaytimeFull[]) ?? []
  );
  const [playtimeUnit, setPlaytimeUnit] = useState<PlaytimeUnit>("hours");
  const [genreDistData, setGenreDistData] = useState<GenreCount[]>(() =>
    (getReportsPublicCache()?.genreDistData as GenreCount[]) ?? []
  );
  const [valueData, setValueData] = useState<ValueScoreGame[]>(() =>
    (getReportsPublicCache()?.valueData as ValueScoreGame[]) ?? []
  );
  const [loading, setLoading] = useState(() => !getReportsPublicCache());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadData() {
      setError(null);
      const cached = getReportsPublicCache();
      if (cached) {
        setPlaytimeData(cached.playtimeData as GenrePlaytimeFull[]);
        setGenreDistData(cached.genreDistData as GenreCount[]);
        setValueData(cached.valueData as ValueScoreGame[]);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const result = await prefetchReportsPublic();
        if (result) {
          setPlaytimeData(result.playtimeData as GenrePlaytimeFull[]);
          setGenreDistData(result.genreDistData as GenreCount[]);
          setValueData(result.valueData as ValueScoreGame[]);
        } else {
          throw new Error("Failed to fetch chart data");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "An error occurred");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div className={styles['reports-page']}>
      <h1 className={styles.title}>Reports</h1>
      <p className={styles.subtitle}>
        Catalog-wide analytics from SteamSpy and our game database
      </p>

      {error && <p className={styles.error}>{error}</p>}

      {loading && (
        <>
          {[...Array(3)].map((_, i) => (
            <div key={i} className={styles['skeleton-section']}>
              <div className={styles['skeleton-heading']} />
              <div className={styles['skeleton-desc']} />
              <div className={styles['skeleton-chart']} />
            </div>
          ))}
        </>
      )}

      {!loading && !error && (
        <>
          {playtimeData.length > 0 && (
            <section className={styles['chart-section']}>
              <h2 className={styles['section-title']}>
                Average vs median playtime by genre
              </h2>
              <p className={styles['chart-desc']}>
                SteamSpy data. Median is typically lower than average (outliers
                skew the mean up).
              </p>
              <div className={styles['unit-selector']}>
                <label htmlFor="playtime-unit-select" className={styles['game-selector-label']}>
                  Display unit
                </label>
                <select
                  id="playtime-unit-select"
                  value={playtimeUnit}
                  onChange={(e) => setPlaytimeUnit(e.target.value as PlaytimeUnit)}
                  className={styles['game-select']}
                  aria-label="Display playtime by genre values in"
                >
                  <option value="minutes">Minutes</option>
                  <option value="hours">Hours</option>
                  <option value="days">Days</option>
                </select>
              </div>
              <PlaytimeByGenreChart data={playtimeData} showMedian unit={playtimeUnit} />
            </section>
          )}

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Genre distribution
            </h2>
            <p className={styles['chart-desc']}>
              How games in our database are distributed by genre.
            </p>
            {genreDistData.length > 0 ? (
              <GenreDistributionChart data={genreDistData} />
            ) : (
              <p className={styles.status}>No genre data available.</p>
            )}
          </section>

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Top value games (hours per dollar)
            </h2>
            <p className={styles['chart-desc']}>
              SteamSpy data: top games by average playtime ÷ price. Higher = more
              bang for your buck.
            </p>
            {valueData.length > 0 ? (
              <ValueScoreChart data={valueData} />
            ) : (
              <p className={styles.status}>No value data available.</p>
            )}
          </section>
        </>
      )}
    </div>
  );
}
