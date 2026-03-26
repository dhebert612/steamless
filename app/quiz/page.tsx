"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import GenreSelector from "@/app/components/quiz/GenreSelector";
import RadioGroup from "@/app/components/quiz/RadioGroup";
import QuizProgress from "@/app/components/quiz/QuizProgress";
import styles from "./page.module.css";

const PRICE_OPTIONS = [
  { value: "free", label: "Free to Play", description: "Only free games" },
  { value: "under10", label: "Under $10", description: "Budget-friendly picks" },
  { value: "under30", label: "Under $30", description: "Mid-range titles" },
  { value: "under60", label: "Under $60", description: "Including AAA releases" },
  { value: "any", label: "Any Price", description: "Show me everything" },
];

const PLAY_STYLE_OPTIONS = [
  { value: "solo", label: "Solo", description: "Single-player experiences" },
  { value: "coop", label: "Co-op", description: "Play together with friends" },
  { value: "competitive", label: "Competitive", description: "PvP and ranked modes" },
  { value: "any", label: "Any", description: "I enjoy all styles" },
];

const SESSION_LENGTH_OPTIONS = [
  { value: "quick", label: "Quick Sessions", description: "15-30 minute bursts" },
  { value: "medium", label: "Medium Sessions", description: "1-2 hour sessions" },
  { value: "long", label: "Long Sessions", description: "Deep 3+ hour dives" },
  { value: "any", label: "Any Length", description: "Depends on my mood" },
];

export default function QuizPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [genres, setGenres] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState("any");
  const [playStyle, setPlayStyle] = useState("any");
  const [sessionLength, setSessionLength] = useState("any");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pre-fill if retaking
  useEffect(() => {
    fetch("/api/quiz")
      .then((res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (data?.quiz) {
          setGenres(data.quiz.genres);
          setPriceRange(data.quiz.priceRange);
          setPlayStyle(data.quiz.playStyle);
          setSessionLength(data.quiz.sessionLength);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const canAdvance = step === 0 ? genres.length > 0 : true;

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ genres, priceRange, playStyle, sessionLength }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to save quiz");
      }
      router.push(`/recommendations?t=${Date.now()}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (step < 3) {
      setStep(step + 1);
    } else {
      handleSubmit();
    }
  };

  if (loading) {
    return <div className={styles.loading}>Loading quiz...</div>;
  }

  return (
    <div className={styles["page-wrapper"]}>
      <h1 className={styles.heading}>Game Taste Quiz</h1>
      <p className={styles.subheading}>
        Help us understand what you like so we can recommend games for you.
      </p>

      <QuizProgress currentStep={step} />

      {step === 0 && (
        <div>
          <h2 className={styles["step-title"]}>What genres do you enjoy?</h2>
          <p className={styles["step-hint"]}>Select at least one genre</p>
          <GenreSelector selected={genres} onChange={setGenres} />
        </div>
      )}

      {step === 1 && (
        <div>
          <h2 className={styles["step-title"]}>What&apos;s your price range?</h2>
          <RadioGroup
            name="priceRange"
            options={PRICE_OPTIONS}
            selected={priceRange}
            onChange={setPriceRange}
          />
        </div>
      )}

      {step === 2 && (
        <div>
          <h2 className={styles["step-title"]}>How do you like to play?</h2>
          <RadioGroup
            name="playStyle"
            options={PLAY_STYLE_OPTIONS}
            selected={playStyle}
            onChange={setPlayStyle}
          />
        </div>
      )}

      {step === 3 && (
        <div>
          <h2 className={styles["step-title"]}>How long are your gaming sessions?</h2>
          <RadioGroup
            name="sessionLength"
            options={SESSION_LENGTH_OPTIONS}
            selected={sessionLength}
            onChange={setSessionLength}
          />
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      <div className={styles["nav-buttons"]}>
        {step > 0 ? (
          <button
            type="button"
            data-testid="quiz-back"
            className={`${styles.btn} ${styles["btn-secondary"]}`}
            onClick={() => setStep(step - 1)}
          >
            Back
          </button>
        ) : (
          <div />
        )}
        <button
          type="button"
          data-testid="quiz-next"
          className={`${styles.btn} ${styles["btn-primary"]}`}
          onClick={handleNext}
          disabled={!canAdvance || submitting}
        >
          {step < 3 ? "Next" : submitting ? "Saving..." : "Get Recommendations"}
        </button>
      </div>
    </div>
  );
}
