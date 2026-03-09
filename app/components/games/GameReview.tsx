"use client";

import { useState, useEffect } from 'react';
import styles from './GameReview.module.css';
import { useReviewContext } from './ReviewContext';

// Filled thumbs up SVG icon
const ThumbUpFilled = () => (
    <svg className={styles['review-icon']} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
        <path d="M2 20h2c.55 0 1-.45 1-1v-9c0-.55-.45-1-1-1H2v11zm19.83-7.12c.11-.25.17-.52.17-.8V11c0-1.1-.9-2-2-2h-5.5l.92-4.65c.05-.22.02-.46-.08-.66-.23-.45-.52-.86-.88-1.22L14 2 7.59 8.41C7.21 8.79 7 9.3 7 9.83v7.84C7 18.95 8.05 20 9.34 20h8.11c.7 0 1.36-.37 1.72-.97l2.66-6.15z"/>
    </svg>
);

// Filled thumbs down SVG icon
const ThumbDownFilled = () => (
    <svg className={styles['review-icon']} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
        <path d="M22 4h-2c-.55 0-1 .45-1 1v9c0 .55.45 1 1 1h2V4zM2.17 11.12c-.11.25-.17.52-.17.8V13c0 1.1.9 2 2 2h5.5l-.92 4.65c-.05.22-.02.46.08.66.23.45.52.86.88 1.22L10 22l6.41-6.41c.38-.38.59-.89.59-1.42V6.34C17 5.05 15.95 4 14.66 4h-8.1c-.71 0-1.36.37-1.72.97l-2.67 6.15z"/>
    </svg>
);

export function GameReview({ gameId, userId }: { gameId: number, userId: number | null}) {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [, setMessage] = useState<string>('');
    const [currentReview, setCurrentReview] = useState<boolean | null>(null);
    const [currentReviewId, setCurrentReviewId] = useState<number | null>(null);
    const { updateStats } = useReviewContext();

    useEffect(() => {
        if (userId) {
            // Fetch user's existing review for this game
            fetch(`/api/review/game/${gameId}`)
                .then(res => res.json())
                .then(data => {
                    interface Review {
                        id: number;
                        UserId: number;
                        review: boolean;
                    }

                    const userReview = data.review?.find((r: Review) => r.UserId === userId);
                    if (userReview) {
                        setCurrentReview(userReview.review);
                        setCurrentReviewId(userReview.id ?? null);
                    }
                })
                .catch(err => console.error('Failed to fetch existing review:', err));
        }
    }, [userId, gameId]);

    if (!userId) {
        return (
            <div>
                <p className={styles['login-message']}>Please log in to leave a review.</p>
            </div>
        );
    }

    const submitReview = async (reviewType: 'good' | 'bad') => {
        if (isSubmitting) return;

        const newReviewValue = reviewType === 'good';
        const previousReview = currentReview;

        // If same as current, delete the review
        if (currentReview === newReviewValue) {
            setIsSubmitting(true);
            setMessage('');
            try {
                // Must delete by review id; try to ensure we have it
                let reviewId = currentReviewId;
                if (!reviewId) {
                    // try to fetch the review id for this user/game
                    const res = await fetch(`/api/review/game/${gameId}`);
                    const d = await res.json();
                    interface UserReview {
                        id?: number;
                        UserId: number;
                        review: boolean;
                    }
                    const userReview = d.review?.find((r: UserReview) => r.UserId === userId);
                    reviewId = userReview?.id ?? null;
                }

                if (!reviewId) {
                    setMessage('Unable to find review id to delete');
                    return;
                }

                const response = await fetch(`/api/review/${reviewId}`, {
                    method: 'DELETE',
                });
                const data = await response.json();
                if (response.ok) {
                    setMessage(data.message || 'Review deleted');
                    setCurrentReview(null);
                    setCurrentReviewId(null);
                    updateStats(null, previousReview);
                } else {
                    setMessage(data.error || 'Failed to delete review');
                }
            } catch (e) {
                console.error('Failed to delete review:', e);
                setMessage('Failed to delete review. Please try again.');
            } finally {
                setIsSubmitting(false);
            }
            return;
        }

        setIsSubmitting(true);
        setMessage('');

        try {
            const reviewValue = reviewType === 'good' ? '1' : '0';
            const response = await fetch(`/api/review?gameId=${gameId}&review=${reviewValue}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
            });

            const data = await response.json();

            if (response.ok) {
                setMessage(data.message || `${reviewType === 'good' ? 'Positive' : 'Negative'} review submitted successfully!`);
                setCurrentReview(newReviewValue);
                updateStats(newReviewValue, previousReview);
            } else {
                setMessage(data.error || 'Failed to submit review');
            }
        } catch (e) {
            console.error('Failed to submit review:', e);
            setMessage('Failed to submit review. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const goodReview = () => submitReview('good');
    const badReview = () => submitReview('bad');

    return (
        <div className={styles['review-container']}>
            <div className={styles['button-container']}>
                <button
                    onClick={goodReview}
                    disabled={isSubmitting}
                    className={`${styles['review-button']} ${currentReview === true ? styles['review-button-selected'] : ''}`}
                    aria-label="Give a positive review"
                >
                    <ThumbUpFilled />
                </button>
                <button
                    onClick={badReview}
                    disabled={isSubmitting}
                    className={`${styles['review-button']} ${currentReview === false ? styles['review-button-selected'] : ''}`}
                    aria-label="Give a negative review"
                >
                    <ThumbDownFilled />
                </button>
            </div>
        </div>
    );
}