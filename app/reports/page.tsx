import { getSteamSpyPlaytimeFullByGenres } from "@/lib/steamspy-genre";
import { getGenreDistribution } from "@/lib/crud";
import { getTopValueGames } from "@/lib/steamspy-top";
import GenreDistributionChart from "@/app/components/compare/GenreDistributionChart";
import ValueScoreChart from "@/app/components/compare/ValueScoreChart";
import PlaytimeSection from "./PlaytimeSection";
import styles from "./page.module.css";

export default async function ReportsPage() {
  const [playtimeData, genreDistData, valueData] = await Promise.all([
    getSteamSpyPlaytimeFullByGenres(),
    getGenreDistribution(),
    getTopValueGames(15),
  ]);

  return (
    <div className={styles["reports-page"]}>
      <h1 className={styles.title}>Reports</h1>
      <p className={styles.subtitle}>
        Catalog-wide analytics from SteamSpy and our game database
      </p>

      {playtimeData.length > 0 && (
        <section className={styles["chart-section"]}>
          <h2 className={styles["section-title"]}>Average vs median playtime by genre</h2>
          <p className={styles["chart-desc"]}>
            SteamSpy data. Median is typically lower than average (outliers skew the mean up).
          </p>
          <PlaytimeSection data={playtimeData} />
        </section>
      )}

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Genre distribution</h2>
        <p className={styles["chart-desc"]}>
          How games in our database are distributed by genre.
        </p>
        {genreDistData.length > 0 ? (
          <GenreDistributionChart data={genreDistData} />
        ) : (
          <p className={styles.status}>No genre data available.</p>
        )}
      </section>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Top value games (hours per dollar)</h2>
        <p className={styles["chart-desc"]}>
          SteamSpy data: top games by average playtime ÷ price. Higher = more bang for your buck.
        </p>
        {valueData.length > 0 ? (
          <ValueScoreChart data={valueData} />
        ) : (
          <p className={styles.status}>No value data available.</p>
        )}
      </section>
    </div>
  );
}
