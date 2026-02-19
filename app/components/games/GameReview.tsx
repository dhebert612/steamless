'use client';

import { useState, useEffect } from 'react';
import styles from './GameReview.module.css';
import { useReviewContext } from './ReviewContext';

export function GameReview({ gameId, userId }: { gameId: number, userId: number | null}) {
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [message, setMessage] = useState<string>('');
    const [currentReview, setCurrentReview] = useState<boolean | null>(null);
    const { updateStats } = useReviewContext();

    useEffect(() => {
        if (userId) {
            // Fetch user's existing review for this game
            fetch(`/api/review/game/${gameId}`)
                .then(res => res.json())
                .then(data => {
                    interface Review {
                        UserId: number;
                        review: boolean;
                    }

                    const userReview = data.review?.find((review: Review) => review.UserId === userId);
                    if (userReview) {
                        setCurrentReview(userReview.review);
                    }
                })
                .catch(err => console.error('Failed to fetch existing review:', err));
        }
    }, [userId, gameId]);

    if (!userId) {
        return (
            <div>
                <p className={styles.loginMessage}>Please log in to leave a review.</p>
            </div>
        );
    }

    const submitReview = async (reviewType: 'good' | 'bad') => {
        if (isSubmitting) return;

        const newReviewValue = reviewType === 'good';
        if (currentReview === newReviewValue) return;

        setIsSubmitting(true);
        setMessage('');

        const previousReview = currentReview;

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
        <div className={styles.reviewContainer}>
            <h2 className={styles.sectionTitle}>Reviews & Comments</h2>
            <div className={styles.buttonContainer}>
                <button
                    onClick={goodReview}
                    disabled={isSubmitting}
                    className={`${styles.reviewButton} ${currentReview === true ? styles.reviewButtonSelected : ''}`}
                >
                    👍
                </button>
                <button
                    onClick={badReview}
                    disabled={isSubmitting}
                    className={`${styles.reviewButton} ${currentReview === false ? styles.reviewButtonSelected : ''}`}
                >
                    👎
                </button>
            </div>
        </div>
    );
}