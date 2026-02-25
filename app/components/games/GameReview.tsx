"use client";

import { useState, useEffect } from 'react';
import Image from 'next/image';
import styles from './GameReview.module.css';
import thumbUp from '../../icons/thumbsup.png';
import thumbDown from '../../icons/thumbsdown.png';
import { useReviewContext } from './ReviewContext';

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
                <p className={styles.loginMessage}>Please log in to leave a review.</p>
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
        <div className={styles.reviewContainer}>
            <div className={styles.buttonContainer}>
                <button
                    onClick={goodReview}
                    disabled={isSubmitting}
                    className={`${styles.reviewButton} ${currentReview === true ? styles.reviewButtonSelected : ''}`}
                    aria-label="Give a positive review"
                >
                    <Image src={thumbUp} alt="Thumbs up" className={styles.reviewIcon} />
                </button>
                <button
                    onClick={badReview}
                    disabled={isSubmitting}
                    className={`${styles.reviewButton} ${currentReview === false ? styles.reviewButtonSelected : ''}`}
                    aria-label="Give a negative review"
                >
                    <Image src={thumbDown} alt="Thumbs down" className={styles.reviewIcon} />
                </button>
            </div>
        </div>
    );
}