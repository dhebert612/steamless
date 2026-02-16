'use client';
import { useState, useEffect } from "react";
import styles from "./GameDescription.module.css";

export function PostComment({ gameId, onCommentPosted }: { gameId: Number; onCommentPosted?: () => void }){
    const [comment, setComment] = useState('');
    const [userId, setUserId] = useState<Number | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    useEffect(() => {
        // Fetch current user session
        fetch('/api/auth/me')
            .then(res => res.json())
            .then(data => {
                setUserId(data.user?.userId ?? null);
            })
            .finally(() => setIsLoading(false));
    }, []);
    const onSubmit = async (e: React.SubmitEvent) => {
        e.preventDefault();
        if(!userId) return;
        const baseUrl = '/api/comment';
        const queryString = new URLSearchParams({userId: userId.toString(), gameId: gameId.toString(), comment: comment}).toString();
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
            <div className={styles.loginPrompt}>
                <p>Please <a href="/api/auth/steam">sign in through Steam</a> to leave a comment</p>
            </div>
        );
    }
    return(
        <div className={styles.commentForm}>
            <form onSubmit={onSubmit} className={styles.commentFormInner}>
                <input 
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share your thoughts about this game..."
                    className={styles.commentInput}
                    required
                />
                <button 
                    type="submit" 
                    className={styles.commentSubmitBtn}
                    disabled={!comment.trim()}
                >
                    Post Comment
                </button>
            </form>
        </div>
    );
}