'use client';
import { useState } from "react";
import styles from "./GameDescription.module.css";

export function PostComment({ userId, gameId, onCommentPosted }: { userId: number | null, gameId: number; onCommentPosted?: () => void }){
    const [comment, setComment] = useState('');

    const onSubmit = async (e: React.SubmitEvent) => {
        e.preventDefault();
        if(!userId) return;
        const baseUrl = '/api/comment';
        const queryString = new URLSearchParams({ gameId: gameId.toString(), comment: comment}).toString();
        try {
            await fetch(`${baseUrl}?${queryString}`, { method: 'POST' });
            setComment('');
            onCommentPosted?.();
        } catch (error) {
            console.error('Failed to post comment:', error);
        }
    };
    if (!userId) {
        return (
            <div className={styles['login-prompt']}>
                <p>Please <a href="/api/auth/steam">sign in through Steam</a> to leave a comment</p>
            </div>
        );
    }
    return(
        <div className={styles['comment-form']}>
            <form onSubmit={onSubmit} className={styles['comment-form-inner']}>
                <input 
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your thoughts about this game..."
                    className={styles['comment-input']}
                    required
                />
                <button 
                    type="submit" 
                    className={styles['comment-submit-btn']}
                    disabled={!comment.trim()}
                >
                    Post Comment
                </button>
            </form>
        </div>
    );
}