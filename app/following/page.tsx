'use client';

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./page.module.css";
import { EMOJI_MAP, type EmojiType } from "@/lib/emojiConfig";

interface FeedItem {
    type: "reaction" | "comment" | "review";
    id: number;
    userId: number;
    username: string;
    profilePicture: string | null;
    emoji?: string;
    gameId?: number | null;
    gameName?: string | null;
    commentId?: number | null;
    comment?: string;
    review?: boolean;
    createdAt: string;
}

interface Friend {
    steamid: string;
    personaname?: string;
    avatarfull?: string;
    personastate?: number;
    lastlogoff?: number;
}

function formatTimeAgo(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSecs = Math.floor(diffMs / 1000);
    const diffMins = Math.floor(diffSecs / 60);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffSecs < 60) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const PAGE_SIZE = 12;
const POLL_INTERVAL = 30000; // 30 seconds

interface FeedCache {
    data: FeedItem[];
    timestamp: number;
}

function getStatusText(personastate?: number): string {
    switch (personastate) {
        case 1: return "Online";
        case 2: return "Busy";
        case 3: return "Away";
        case 4: return "Snooze";
        case 5: return "Looking to trade";
        case 6: return "Looking to play";
        default: return "Offline";
    }
}

export default function Following() {
    const [feed, setFeed] = useState<FeedItem[]>([]);
    const [friends, setFriends] = useState<Friend[]>([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [loading, setLoading] = useState(false);
    const [initialLoad, setInitialLoad] = useState(true);
    const [friendsLoading, setFriendsLoading] = useState(true);
    const sentinelRef = useRef<HTMLDivElement | null>(null);
    const scrollAreaRef = useRef<HTMLDivElement | null>(null);
    const sidebarRef = useRef<HTMLElement | null>(null);
    const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
    const feedCacheRef = useRef<Map<number, FeedCache>>(new Map());
    const lastRefreshRef = useRef<number>(0);

    const fetchFeed = useCallback(async (pageNum: number) => {
        if (loading) return;
        setLoading(true);
        try {
            const res = await fetch(`/api/feed?page=${pageNum}&total=${PAGE_SIZE}`);
            if (!res.ok) throw new Error("Failed to fetch feed");
            const data: { items: FeedItem[]; hasMore: boolean } = await res.json();
            
            // Update cache
            feedCacheRef.current.set(pageNum, {
                data: data.items,
                timestamp: Date.now(),
            });
            lastRefreshRef.current = Date.now();

            setFeed((prev) => pageNum === 1 ? data.items : [...prev, ...data.items]);
            setHasMore(data.hasMore);
            setPage(pageNum);
        } catch (err) {
            console.error("Feed fetch error:", err);
        } finally {
            setLoading(false);
            setInitialLoad(false);
        }
    }, [loading]);

    // Fetch friends list
    useEffect(() => {
        async function fetchFriends() {
            try {
                const meRes = await fetch('/api/auth/me');
                if (!meRes.ok) return;
                const meData = await meRes.json();
                const steamId = meData.user?.steamId;
                if (!steamId) return;

                const friendsRes = await fetch(`/api/profile/steam/friends?steamId=${steamId}`);
                if (!friendsRes.ok) return;
                const friendsData = await friendsRes.json();
                
                // Sort: online first, then by name
                const sorted = (friendsData.friends || []).sort((a: Friend, b: Friend) => {
                    const aOnline = a.personastate && a.personastate > 0 ? 1 : 0;
                    const bOnline = b.personastate && b.personastate > 0 ? 1 : 0;
                    if (aOnline !== bOnline) return bOnline - aOnline;
                    return (a.personaname || '').localeCompare(b.personaname || '');
                });
                setFriends(sorted);
            } catch (err) {
                console.error('Failed to fetch friends:', err);
            } finally {
                setFriendsLoading(false);
            }
        }
        fetchFriends();
    }, []);

    // Initial load
    useEffect(() => {
        fetchFeed(1);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Setup polling for new feed updates
    useEffect(() => {
        const startPolling = () => {
            pollIntervalRef.current = setInterval(() => {
                // Only poll if page is visible
                if (document.visibilityState === 'visible' && !loading && initialLoad === false) {
                    fetchFeed(1);
                }
            }, POLL_INTERVAL);
        };

        const stopPolling = () => {
            if (pollIntervalRef.current) {
                clearInterval(pollIntervalRef.current);
                pollIntervalRef.current = null;
            }
        };

        // Start polling
        startPolling();

        // Listen for visibility changes
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                startPolling();
            } else {
                stopPolling();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            stopPolling();
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [loading, initialLoad, fetchFeed]);

    // FIX (#81): Forward wheel events from whitespace to the feed scroll area.
    //
    // The page layout has .scroll-area (overflow-y: auto) as the feed's scroll
    // container, but it only covers the feed column (~556px). The large whitespace
    // areas — body background on the left/right of the 900px page-wrapper, and
    // the flex gap between the feed and sidebar — are outside .scroll-area in the
    // DOM, so wheel events there have nothing to scroll.
    //
    // This listener catches wheel events on the entire document and manually
    // scrolls .scroll-area, UNLESS the cursor is over the sidebar (which has its
    // own independent scroll). This makes whitespace behave as if it were part of
    // the feed scroll zone without changing the two-scroll-zone architecture.
    useEffect(() => {
        const scrollArea = scrollAreaRef.current;
        const sidebar = sidebarRef.current;
        if (!scrollArea) return;

        const handleWheel = (e: WheelEvent) => {
            // Don't interfere if the user is scrolling over the sidebar —
            // the sidebar has its own overflow-y: auto for the friends list.
            if (sidebar && sidebar.contains(e.target as Node)) return;

            // Don't interfere if already inside the scroll area — it handles
            // its own scroll natively via overflow-y: auto.
            if (scrollArea.contains(e.target as Node)) return;

            // The wheel event landed on whitespace (body, page-wrapper gap, etc.)
            // Forward it to the feed scroll area using scrollBy with smooth
            // behavior so it matches the native scroll feel. Direct scrollTop
            // assignment causes jagged jumps because it bypasses the browser's
            // scroll interpolation.
            scrollArea.scrollBy({ top: e.deltaY, behavior: 'smooth' });
        };

        document.addEventListener('wheel', handleWheel, { passive: true });
        return () => document.removeEventListener('wheel', handleWheel);
    }, []);

    // Infinite scroll via IntersectionObserver on the scroll container
    useEffect(() => {
        if (!sentinelRef.current || !hasMore) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && hasMore && !loading) {
                    fetchFeed(page + 1);
                }
            },
            { root: scrollAreaRef.current, rootMargin: "200px" }
        );

        observer.observe(sentinelRef.current);
        return () => observer.disconnect();
    }, [hasMore, loading, page, fetchFeed]);

    return (
        <div className={styles['page-wrapper']}>
            <div className={styles.container}>
                <h1 className={styles.title}>Following Feed</h1>

                <div ref={scrollAreaRef} className={styles['scroll-area']}>
                {initialLoad && (
                    <div className={styles['loading-container']}>
                        <div className={styles.spinner} />
                        <p>Loading feed...</p>
                    </div>
                )}

                {!initialLoad && feed.length === 0 && (
                    <p className={styles.empty}>No activity from friends yet.</p>
                )}

                <div className={styles.feed}>
                    {feed.map((item, index) => (
                        <div key={`${item.type}-${item.id}-${index}`} className={styles.card}>
                            {/* Top row: avatar + user info */}
                            <div className={styles['card-top']}>
                                <Image
                                    src={item.profilePicture || "/default-avatar.png"}
                                    alt={item.username}
                                    width={44}
                                    height={44}
                                    className={styles.avatar}
                                    unoptimized
                                />
                                <div className={styles['card-header']}>
                                    <div className={styles['user-row']}>
                                        <span className={styles.username}>{item.username}</span>
                                        <span className={styles.action}>
                                            {item.type === "review"
                                                ? "reviewed"
                                                : item.type === "comment"
                                                ? "commented on"
                                                : "reacted to"}
                                        </span>
                                    </div>
                                    <span className={styles.timestamp}>{formatTimeAgo(item.createdAt)}</span>
                                </div>
                            </div>

                            {/* Content area */}
                            {item.type === "review" && item.review !== undefined && (
                                <span className={`${styles['review-badge']} ${item.review ? styles.positive : styles.negative}`}>
                                    {item.review ? "👍 Recommended" : "👎 Not Recommended"}
                                </span>
                            )}

                            {item.type === "comment" && item.comment && (
                                <p className={styles['comment-text']}>&ldquo;{item.comment}&rdquo;</p>
                            )}

                            {item.type === "reaction" && item.emoji && (
                                <span className={styles['reaction-emoji']}>
                                    {EMOJI_MAP[item.emoji as EmojiType] || item.emoji}
                                </span>
                            )}

                            {/* Game preview image */}
                            {item.gameId && (
                                <Link href={`/games/${item.gameId}`} className={styles['game-preview']}>
                                    <Image
                                        src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${item.gameId}/library_600x900.jpg`}
                                        alt={item.gameName || "Game"}
                                        width={460}
                                        height={15}
                                        className={styles['game-image']}
                                        unoptimized
                                    />
                                </Link>
                            )}
                        </div>
                    ))}
                </div>

                {/* Sentinel element for infinite scroll */}
                <div ref={sentinelRef} className={styles.sentinel}>
                    {loading && !initialLoad && (
                        <div className={styles['loading-container']}>
                            <div className={styles.spinner} />
                        </div>
                    )}
                </div>

                {!hasMore && feed.length > 0 && (
                    <p className={styles['end-message']}>You&apos;re all caught up!</p>
                )}
            </div>
            </div>

            {/* Friends Sidebar */}
            <aside ref={sidebarRef} className={styles.sidebar}>
                <h2 className={styles['sidebar-title']}>Friends</h2>
                <div className={styles['friends-list']}>
                    {friendsLoading ? (
                        <div className={styles['sidebar-loading']}>
                            <div className={styles.spinner} />
                        </div>
                    ) : friends.length === 0 ? (
                        <p className={styles['no-friends']}>No friends found</p>
                    ) : (
                        friends.map((friend) => (
                            <div key={friend.steamid} className={styles['friend-item']}>
                                <div className={styles['friend-avatar-wrapper']}>
                                    <Image
                                        src={friend.avatarfull || "/default-avatar.png"}
                                        alt={friend.personaname || "Friend"}
                                        width={36}
                                        height={36}
                                        className={styles['friend-avatar']}
                                        unoptimized
                                    />
                                    <span className={`${styles['status-dot']} ${friend.personastate && friend.personastate > 0 ? styles.online : styles.offline}`} />
                                </div>
                                <div className={styles['friend-info']}>
                                    <span className={styles['friend-name']}>{friend.personaname || "Unknown"}</span>
                                    <span className={styles['friend-status']}>{getStatusText(friend.personastate)}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </aside>
        </div>
    );
}