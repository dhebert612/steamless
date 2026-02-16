'use client';
import { useState, useEffect } from "react";
import styles from "./GameDescription.module.css";

export function PostComment({ gameId }: { gameId: Number }){
    const [comment, setComment] = useState('');
    const [userId, setUserId] = useState<Number | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    
    const onSubmit = async (e: React.SubmitEvent) => {
        e.preventDefault
        const baseUrl = '/api/comment';
        const queryString = new URLSearchParams({userId: userId.toString(), gameId: gameId.toString(), comment: comment}).toString();
        await fetch(`${baseUrl}?${queryString}`, { method: 'POST' });
        setComment('');
    };
    return(
        <div>
            <form>
                <input type="text">Your comment</input>
                <button onSubmit={onSubmit}>
                    Comment
                </button>
            </form>
        </div>
    );
}