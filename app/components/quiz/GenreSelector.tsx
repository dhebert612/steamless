"use client";

import styles from "./quiz.module.css";

const AVAILABLE_GENRES = [
  "Action",
  "Adventure",
  "RPG",
  "Strategy",
  "FPS",
  "Horror",
  "Simulation",
  "Puzzle",
  "Platformer",
  "Racing",
  "Sports",
  "Casual",
  "Indie",
  "Open World",
  "Survival",
];

interface GenreSelectorProps {
  selected: string[];
  onChange: (genres: string[]) => void;
}

export default function GenreSelector({ selected, onChange }: GenreSelectorProps) {
  const toggle = (genre: string) => {
    if (selected.includes(genre)) {
      onChange(selected.filter((g) => g !== genre));
    } else {
      onChange([...selected, genre]);
    }
  };

  return (
    <div className={styles["genre-grid"]}>
      {AVAILABLE_GENRES.map((genre) => (
        <button
          key={genre}
          type="button"
          className={`${styles["genre-btn"]} ${selected.includes(genre) ? styles["genre-btn-active"] : ""}`}
          onClick={() => toggle(genre)}
        >
          {genre}
        </button>
      ))}
    </div>
  );
}
