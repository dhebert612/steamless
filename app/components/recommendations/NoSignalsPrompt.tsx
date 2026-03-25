"use client";

import Link from "next/link";
import styles from "./NoSignalsPrompt.module.css";

interface NoSignalsPromptProps {
  hasSteam: boolean;
  hasQuiz: boolean;
}

export default function NoSignalsPrompt({ hasSteam, hasQuiz }: NoSignalsPromptProps) {
  return (
    <div className={styles.prompt}>
      <h2 className={styles.title}>We need to know you better!</h2>
      <p className={styles.description}>
        To recommend games, we need at least one signal about your taste.
      </p>
      <div className={styles.actions}>
        {!hasQuiz && (
          <Link href="/quiz" className={styles["action-btn"]}>
            Take the Taste Quiz
          </Link>
        )}
        {!hasSteam && (
          <Link href="/api/auth/steam" className={styles["action-link"]}>
            Link your Steam account
          </Link>
        )}
      </div>
    </div>
  );
}
