"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { FriendPredictionResult } from "@/lib/game-types";
import styles from "./FriendsPlayingSidebar.module.css";

interface Props {
  gameId: number;
  gameName: string;
}

function fmt(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function FriendRow({ f }: { f: FriendPredictionResult }) {
  const hasActual = f.actualMinutes != null && f.actualMinutes > 0;

  let actualLabel: React.ReactNode;
  if (f.isPrivate) actualLabel = <span className={styles.dim}>Private</span>;
  else if (!f.ownsGame) actualLabel = <span className={styles.dim}>—</span>;
  else if (!hasActual) actualLabel = <span className={styles.dim}>Not played</span>;
  else actualLabel = fmt(f.actualMinutes!);

  return (
    <li className={styles.row}>
      {/* Col 1: avatar + name */}
      <Link
        href={`https://steamcommunity.com/profiles/${f.steamId}`}
        target="_blank"
        rel="noopener noreferrer"
        className={styles["friend-cell"]}
      >
        {f.avatarUrl ? (
          <Image src={f.avatarUrl} alt="" className={styles.avatar} width={26} height={26} />
        ) : (
          <span className={styles["avatar-placeholder"]} aria-hidden>?</span>
        )}
        <span className={styles.name}>{f.personaName}</span>
      </Link>

      {/* Col 2: predicted */}
      <span className={styles.cell}>
        {f.predictedMinutes != null ? fmt(f.predictedMinutes) : <span className={styles.dim}>—</span>}
      </span>

      {/* Col 3: actual */}
      <span className={styles.cell}>{actualLabel}</span>

      {/* Col 4: delta badge */}
      <span className={styles["badge-cell"]}>
        {f.exceedancePercent != null ? (
          <span className={styles.badge} data-exceeded={f.exceedancePercent >= 0}>
            {f.exceedancePercent >= 0 ? "+" : ""}{f.exceedancePercent}%
          </span>
        ) : (
          <span className={styles.dim}>—</span>
        )}
      </span>
    </li>
  );
}

export default function FriendsPlayingSidebar({ gameId, gameName }: Props) {
  const [friends, setFriends] = useState<FriendPredictionResult[] | null>(null);
  const [error, setError] = useState(false);
  const [hidePrivateFriends, setHidePrivateFriends] = useState(false);

  const visibleFriends = useMemo(() => {
    if (!friends) return [];
    if (!hidePrivateFriends) return friends;
    return friends.filter((f) => !f.isPrivate);
  }, [friends, hidePrivateFriends]);

  const privateCount = useMemo(
    () => (friends ? friends.filter((f) => f.isPrivate).length : 0),
    [friends]
  );

  useEffect(() => {
    fetch(`/api/games/${gameId}/friends-prediction`)
      .then((r) => (r.ok ? r.json() as Promise<{ friends: FriendPredictionResult[] }> : Promise.reject()))
      .then((data) => setFriends(data.friends))
      .catch(() => setError(true));
  }, [gameId]);

  return (
    <section className={styles.sidebar} aria-labelledby="friends-pred-heading">
      <h2 id="friends-pred-heading" className={styles.title}>Friends Prediction</h2>
      <p className={styles.hint}>
        Predicted time is from their Steam playtime on similar games we have in our catalog (tag
        overlap), not store averages or ML. Shown only when we have matches; delta only if they own
        this title with playtime. Private libraries or no matches show &quot;—&quot;.
      </p>

      {error ? (
        <p className={styles.empty}>Could not load friends data.</p>
      ) : friends === null ? (
        <p className={styles.empty}>Loading…</p>
      ) : friends.length === 0 ? (
        <p className={styles.empty}>No friends found for {gameName}.</p>
      ) : (
        <>
          {privateCount > 0 && (
            <label className={styles["toggle-row"]}>
              <input
                type="checkbox"
                checked={hidePrivateFriends}
                onChange={(e) => setHidePrivateFriends(e.target.checked)}
              />
              <span className={styles["toggle-label"]}>
                Hide friends with private libraries ({privateCount})
              </span>
            </label>
          )}

          {visibleFriends.length === 0 ? (
            <p className={styles.empty}>
              Everyone in this list has a private library. Turn off the filter above to show them.
            </p>
          ) : (
            <ul className={styles.table}>
              <li className={`${styles.row} ${styles["header-row"]}`} aria-hidden>
                <span className={styles["friend-cell"]}>Friend</span>
                <span className={styles.cell}>Predicted</span>
                <span className={styles.cell}>Actual</span>
                <span className={styles["badge-cell"]}>Delta</span>
              </li>

              {visibleFriends.map((f) => (
                <FriendRow key={f.steamId} f={f} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
