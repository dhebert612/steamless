"use client";

import styles from "./quiz.module.css";

const STEP_LABELS = ["Genres", "Price", "Play Style", "Session"];

interface QuizProgressProps {
  currentStep: number;
}

export default function QuizProgress({ currentStep }: QuizProgressProps) {
  return (
    <div className={styles["progress-bar"]}>
      {STEP_LABELS.map((label, i) => (
        <div
          key={label}
          className={`${styles["progress-step"]} ${i < currentStep ? styles["progress-done"] : ""} ${i === currentStep ? styles["progress-current"] : ""}`}
        >
          <div className={styles["progress-dot"]}>
            {i < currentStep ? "✓" : i + 1}
          </div>
          <span className={styles["progress-label"]}>{label}</span>
        </div>
      ))}
    </div>
  );
}
