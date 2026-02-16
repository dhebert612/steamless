'use client';
import { useState, useEffect } from "react";
import styles from "./GameDescription.module.css";
import { PostComment } from "./PostComment";
import { Delete } from "./Delete";

interface Comment {
    id: number;
    comment: string;
    User: {
        id: Number,
        username: string;
        profilePicture: string;
    };
}

export function GameComments({ gameId }: { gameId: Number }){
    const [comments, setComments] = useState<Comment[]>([]);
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

    const fetchComments = async () => {
        try {
            const data = await fetch(`/api/comment/game/${gameId}`, { method: "GET"});
            const result = await data.json();
            setComments(result.comments || []);
        } catch (error) {
            console.error('Failed to fetch comments:', error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchComments();
    }, [gameId]);

    const handleCommentPosted = () => {
        fetchComments();
    };

    return (
        <section className={styles.reviewsSection}>
          <h2 className={styles.sectionTitle}>Reviews & Comments</h2>
          <div className={styles.reviewsSkeleton}>
            {isLoading ? (
              <>
                {[1,2,3].map((i) => (
                  <div key={i} className={styles.reviewCard}>
                    <div className={styles.reviewAvatar} />
                    <div className={styles.reviewBody}>
                      <div className={styles.reviewHeader} />
                      <div className={styles.reviewLine} />
                      <div className={styles.reviewLine} />
                      <div className={styles.reviewLineShort} />
                    </div>
                  </div>
                ))}
              </>
            ) : (
              comments.map((comment) => (
                <div key={comment.id} className={styles.reviewCard}>
                  <img 
                    src={comment.User.profilePicture}
                    alt={comment.User.username}
                    className={styles.reviewAvatar}
                  />
                  <div className={styles.reviewBody}>
                    <h3 className={styles.commentUsername}>{comment.User.username}</h3>
                    <p className={styles.commentText}>{comment.comment}</p>
                  </div>
                  {comment.User.id === userId && <Delete onDelete={()=>{}}></Delete>}
                </div>
              ))
            )}
            <PostComment userId={userId} gameId={gameId} onCommentPosted={handleCommentPosted}></PostComment>
          </div>
        </section>
    );
}