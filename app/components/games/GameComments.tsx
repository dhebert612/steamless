'use client';
import { useState, useEffect } from "react";
import styles from "./GameDescription.module.css";

export function GameComments(gameId: Number){
    const [comments, setComments] = useState([]);
    useEffect(() => {
        const fetchComments = async () => {
            const data = await fetch(`/api/comment/game/${gameId}`, { method: "GET"});
            setComments(await data.json());
        };
        fetchComments();
    }, []);
    return (
        <section className={styles.reviewsSection}>
          <h2 className={styles.sectionTitle}>Reviews & Comments</h2>
          <div className={styles.reviewsSkeleton}>
            {comments.map((i) => (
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
            
          </div>
        </section>
    );
}