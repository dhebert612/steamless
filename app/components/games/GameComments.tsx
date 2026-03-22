'use client';
import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import styles from "./GameDescription.module.css";
import { PostComment } from "./PostComment";
import { Delete } from "./Delete";
import { ReactionPicker } from "../reaction/ReactionPicker";

interface Comment {
    id: number;
    comment: string;
    User: {
        id: number,
        username: string;
        profilePicture: string;
    };
}

export function GameComments({ gameId }: { gameId: number }){
    const [comments, setComments] = useState<Comment[]>([]);
    const [userId, setUserId] = useState<number | null>(null);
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

    useEffect(() => {
        // Fetch current user session
        fetch('/api/auth/me')
            .then(res => res.json())
            .then(data => {
                setUserId(data.user?.userId ?? null);
            })
            .finally(() => setIsLoading(false));
    }, []);

    const fetchComments = useCallback(async () => {
        try {
            const data = await fetch(`/api/comment/game/${gameId}`, { method: "GET"});
            const result = await data.json();
            setComments(result.comments || []);
        } catch (error) {
            console.error('Failed to fetch comments:', error);
        } finally {
            setIsLoading(false);
        }
    }, [gameId]);

    useEffect(() => {
        fetchComments();
    }, [fetchComments]);

    const handleCommentPosted = () => {
        fetchComments();
    };

    return (
        <section className={styles['reviews-section']}>
          <h2 className={styles['section-title']}>Reviews & Comments</h2>
          <div className={styles['reviews-skeleton']}>
            {isLoading ? (
              <>
                {[1,2,3].map((i) => (
                  <div key={i} className={styles['review-card']}>
                    <div className={styles['review-avatar']} />
                    <div className={styles['review-body']}>
                      <div className={styles['review-header']} />
                      <div className={styles['review-line']} />
                      <div className={styles['review-line']} />
                      <div className={styles['review-line-short']} />
                    </div>
                  </div>
                ))}
              </>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className={styles['review-card']}>
                  <Image
                    src={comment.User.profilePicture}
                    alt={comment.User.username}
                    className={styles['review-avatar']}
                    width={40}
                    height={40}
                  />
                  <div className={styles['review-body']}>
                    <h3 className={styles['comment-username']}>{comment.User.username}</h3>
                    <p className={styles['comment-text']}>{comment.comment}</p>
                    <ReactionPicker targetType="comment" targetId={comment.id} />
                  </div>
                  {comment.User.id === userId && <Delete onDelete={
                    async () => {
                      try {
                        await fetch(`/api/comment/${comment.id}`, { method: 'DELETE' });
                        fetchComments();
                      } catch (e) {
                         console.error('Failed to delete comments:', e);
                      }
                    }
                  }></Delete>}
                </div>
              ))
            )}
            <PostComment userId={userId} gameId={gameId} onCommentPosted={handleCommentPosted}></PostComment>
          </div>
        </section>
    );
}