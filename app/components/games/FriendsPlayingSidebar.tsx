"use client";

import Link from "next/link";
import Image from "next/image";
import type { FriendPlayingGame } from "@/lib/game-types";
import styles from "./FriendsPlayingSidebar.module.css";

interface FriendsPlayingSidebarProps {
  friendsPlaying: FriendPlayingGame[];
  gameName: string;
}

function formatPlaytime(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export default function FriendsPlayingSidebar({
  friendsPlaying,
  gameName,
}: FriendsPlayingSidebarProps) {
  return (
    <section className={styles.sidebar} aria-labelledby="friends-playing-heading">
      <h2 id="friends-playing-heading" className={styles.title}>
        Friends that play this game
      </h2>
      {friendsPlaying.length === 0 ? (
        <p className={styles.empty}>None of your friends play {gameName}</p>
      ) : (
        <ul className={styles['friend-list']}>
          {friendsPlaying.map((friend) => (
            <li key={friend.steamId} className={styles['friend-item']}>
              <Link
                href={`https://steamcommunity.com/profiles/${friend.steamId}`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles['friend-link']}
              >
                {friend.avatarUrl ? (
                  <Image
                    src={friend.avatarUrl}
                    alt=""
                    className={styles.avatar}
                    width={32}
                    height={32}
                  />
                ) : (
                  <span className={styles['avatar-placeholder']} aria-hidden>
                    ?
                  </span>
                )}
                <span className={styles['friend-name']}>{friend.personaName}</span>
                {friend.playtimeMinutes != null && friend.playtimeMinutes > 0 && (
                  <span className={styles.playtime}>
                    {formatPlaytime(friend.playtimeMinutes)}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
