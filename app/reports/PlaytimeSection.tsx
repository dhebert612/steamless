"use client";

import { useState } from "react";
import PlaytimeByGenreChart from "@/app/components/compare/PlaytimeByGenreChart";
import type { GenrePlaytimeFull } from "@/lib/steamspy-genre";
import styles from "./page.module.css";

type PlaytimeUnit = "minutes" | "hours" | "days";

export default function PlaytimeSection({ data }: { data: GenrePlaytimeFull[] }) {
  const [unit, setUnit] = useState<PlaytimeUnit>("hours");

  return (
    <>
      <div className={styles["unit-selector"]}>
        <label htmlFor="reports-playtime-unit-select" className={styles["game-selector-label"]}>
          Display unit
        </label>
        <select
          id="reports-playtime-unit-select"
          value={unit}
          onChange={(e) => setUnit(e.target.value as PlaytimeUnit)}
          className={styles["game-select"]}
          aria-label="Display playtime by genre values in"
        >
          <option value="minutes">Minutes</option>
          <option value="hours">Hours</option>
          <option value="days">Days</option>
        </select>
      </div>
      <PlaytimeByGenreChart data={data} showMedian unit={unit} />
    </>
  );
}
