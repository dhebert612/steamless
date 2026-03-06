'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface ReviewStats {
  reviewEnjoyment: number | undefined;
  reviewCount: number;
}

interface ReviewContextType {
  stats: ReviewStats;
  updateStats: (newReview: boolean | null, previousReview: boolean | null) => void;
}

const ReviewContext = createContext<ReviewContextType | null>(null);

export function useReviewContext() {
  const ctx = useContext(ReviewContext);
  if (!ctx) throw new Error('useReviewContext must be used within ReviewProvider');
  return ctx;
}

export function ReviewProvider({
  initialEnjoyment,
  initialCount,
  children,
}: {
  initialEnjoyment: number | undefined;
  initialCount: number;
  children: ReactNode;
}) {
  const [stats, setStats] = useState<ReviewStats>({
    reviewEnjoyment: initialEnjoyment,
    reviewCount: initialCount,
  });

  const updateStats = useCallback(
    (newReview: boolean | null, previousReview: boolean | null) => {
      setStats((prev) => {
        let positive =
          prev.reviewEnjoyment !== undefined && prev.reviewCount > 0
            ? Math.round((prev.reviewEnjoyment / 100) * prev.reviewCount)
            : 0;
        let total = prev.reviewCount;

        if (previousReview === null && newReview !== null) {
          // Brand-new review
          total += 1;
          if (newReview) positive += 1;
        } else if (previousReview !== null && newReview === null) {
          // Deleted existing review
          total = Math.max(0, total - 1);
          if (previousReview) positive = Math.max(0, positive - 1);
        } else if (previousReview !== null && newReview !== null) {
          // Changed an existing review
          if (previousReview && !newReview) {
            positive -= 1;
          } else if (!previousReview && newReview) {
            positive += 1;
          }
        }

        const enjoyment =
          total > 0 ? Math.round((positive / total) * 1000) / 10 : undefined;

        return { reviewEnjoyment: enjoyment, reviewCount: total };
      });
    },
    []
  );

  return (
    <ReviewContext.Provider value={{ stats, updateStats }}>
      {children}
    </ReviewContext.Provider>
  );
}
