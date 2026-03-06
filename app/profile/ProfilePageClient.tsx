"use client";

/**
 * ProfilePageClient — the fully-interactive profile page.
 *
 * This is a client component (because of all the state/effects), but it receives
 * its initial data (`user`, `isOwnProfile`) as props from the server component at
 * app/profile/[id]/page.tsx so the page can be server-rendered on first load.
 *
 * Features:
 *  - Tabbed layout: Overview · Games · Achievements · Friends · Activity
 *  - Steam library pulled live from the Steam Web API via internal API routes
 *  - Slide-out panel with per-game stats and friends-who-play
 *  - Side-by-side achievement comparison modal against a friend
 *  - Avatar upload + bio editing for the profile owner
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./ProfilePage.module.css";
import type { GameStatsResponse } from "@/app/api/profile/steam/game-stats/route";
import type { FriendWithGame } from "@/app/api/profile/steam/friends-with-game/route";
import type { FriendGameStatsResponse } from "@/app/api/profile/steam/friend-game-stats/route";
import { ReactionPicker } from "../components/reaction/ReactionPicker";

/**
 * App-level user record sourced from the local database (not Steam).
 * steamId links this account to Steam for library/friends data.
 */
interface ProfileUser {
  id: number;
  username: string;
  steamId?: string;
  profilePicture?: string;
  bio?: string;
}

/** A game entry from the Steam GetOwnedGames API response. */
interface OwnedGame {
  appid: number;
  name: string;
  playtime_forever: number;
  img_icon_url: string;
  rtime_last_played?: number;
}

interface Friend {
  steamid: string;
  personaname?: string;
  avatarfull?: string;
  friend_since: number;
  /**
   * Steam persona state: 0=Offline, 1+=Online (various states like Busy, Away, etc.)
   * Used to show green online indicator when >= 1
   */
  personastate?: number;
  /**
   * Unix timestamp of when the friend last logged off.
   * Used to display "Last seen X ago" for offline friends.
   */
  lastlogoff?: number;
}

/** A single achievement entry from the Steam player stats API. */
interface Achievement {
  apiname: string;
  name: string;
  description: string;
  achieved: boolean;
  unlocktime?: number;
  icon?: string;
  icongray?: string;
}

/** Aggregated achievement data for one game, as returned by our achievements route. */
interface GameAchievements {
  gameName: string;
  achievements: Achievement[];
}

/** A game comment written by this user, joined with its parent game record. */
interface Comment {
  id: number;
  comment: string;
  GameId: number;
  Game: {
    id: number;
    name: string;
  };
}

/** A thumbs-up/down game review written by this user, joined with its parent game record. */
interface Review {
  id: number;
  review: boolean;
  GameId: number;
  Game: {
    id: number;
    name: string;
  };
}

type Tab = "overview" | "games" | "achievements" | "friends" | "activity";

/**
 * Props passed from the server component (ProfilePage) to this client component.
 * isOwnProfile gates editing controls so visitors cannot modify another user's data.
 */
interface ProfilePageClientProps {
  user: ProfileUser;
  isOwnProfile: boolean;
}

/** Condenses raw playtime minutes into a display-friendly string (e.g. "45m", "120h", "1.5k hrs"). */
/** Converts raw minutes to a compact string: "45m", "1,234h", "2.5k hrs". */
function formatPlaytime(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 1000) return `${hours.toLocaleString()}h`;
  return `${(hours / 1000).toFixed(1)}k hrs`;
}

/**
 * Formats a Unix timestamp into a human-readable "last seen" string.
 * Shows relative time for recent activity (e.g., "5 minutes ago", "2 hours ago")
 * and falls back to date for older timestamps (e.g., "Jan 15").
 */
function formatLastSeen(timestamp: number): string {
  const now = Date.now();
  const lastSeenMs = timestamp * 1000; // Convert Unix seconds to milliseconds
  const diffMs = now - lastSeenMs;
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Show relative time for recent activity (more intuitive for users)
  if (diffMinutes < 1) return "Just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  // For older timestamps, show the actual date (more useful than "X weeks ago")
  return new Date(lastSeenMs).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export default function ProfilePageClient({
  user: initialUser,
  isOwnProfile,
}: ProfilePageClientProps) {
  // Core data: Steam library, friends list, achievements, and local activity
  const [user, setUser] = useState(initialUser);
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const [games, setGames] = useState<OwnedGame[] | null>(null);
  const [catalogValue, setCatalogValue] = useState<number | null>(null);
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [achievements, setAchievements] = useState<GameAchievements[] | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);

  // Profile editing: bio text, in-flight save errors, and avatar upload state
  const [editingBio, setEditingBio] = useState(false);
  const [bioText, setBioText] = useState(user.bio ?? "");
  const [bioError, setBioError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Game stats slide-out panel state
  const [selectedGame, setSelectedGame] = useState<{ appid: number; name: string } | null>(null);
  const [gameStats, setGameStats] = useState<GameStatsResponse | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  // Friends who play this game
  const [friendsWithGame, setFriendsWithGame] = useState<FriendWithGame[]>([]);
  const [loadingFriendsWithGame, setLoadingFriendsWithGame] = useState(false);

  // Friend comparison modal state
  const [compareFriend, setCompareFriend] = useState<FriendWithGame | null>(null);
  const [friendStats, setFriendStats] = useState<FriendGameStatsResponse | null>(null);
  const [loadingFriendStats, setLoadingFriendStats] = useState(false);
  // showAllComparison: toggles whether the achievement comparison table is truncated to 20 rows
  // or expanded to show every achievement in the game
  const [showAllComparison, setShowAllComparison] = useState(false);
  const comparisonModalRef = useRef<HTMLDivElement>(null);

  // Fetch profile data (comments/reviews)
  const sortedGames = useMemo(
    () => (games ? [...games].sort((a, b) => b.playtime_forever - a.playtime_forever) : null),
    [games]
  );

  // Fetch local activity (comments/reviews) on mount. Kept separate from the Steam fetch
  // below because this uses our own DB and should not be retried or delayed.
  useEffect(() => {
    fetch(`/api/profile/${user.id}`)
      .then((r) => r.json())
      .then((data) => {
        setComments(data.comments ?? []);
        setReviews(data.reviews ?? []);
      })
      .catch(() => {});
  }, [user.id]);

  // Eagerly fetch Steam games and friends on mount so overview stats are available
  // before the user ever clicks those tabs. Separate from the tab-switch effect below
  // because this runs unconditionally at load time rather than on demand.
  useEffect(() => {
    if (!user.steamId) return;

    // Steam's GetOwnedGames and GetFriendList endpoints sometimes return an empty
    // array on the first call, especially for large libraries. Retrying with
    // back-off avoids showing "0 games" on a profile that is actually populated.
    // fetchWithRetry: the Steam API sometimes returns an empty list on the first
    // call (especially for game libraries of users who haven't played recently).
    // We retry up to 3 times with exponential back-off before settling on [].
    const fetchWithRetry = async (
      url: string,
      setter: (data: unknown[]) => void,
      retries = 3,
      delay = 1000
    ) => {
      for (let attempt = 1; attempt <= retries; attempt++) {
        try {
          const res = await fetch(url);
          const data = await res.json();
          const items = data.games ?? data.friends ?? [];
          if (items.length > 0 || attempt === retries) {
            setter(items);
            return;
          }
          // Empty result, wait and retry
          await new Promise((r) => setTimeout(r, delay * attempt));
        } catch {
          if (attempt === retries) {
            setter([]);
          } else {
            await new Promise((r) => setTimeout(r, delay * attempt));
          }
        }
      }
    };

    // Stagger the requests to avoid rate limiting
    fetchWithRetry(
      `/api/profile/steam/games?steamId=${user.steamId}`,
      (items) => setGames(items as OwnedGame[])
    );

    // Delay the friends fetch by 500ms so both requests don't hit Steam's API
    // simultaneously, which can trigger rate limiting on accounts with many friends
    const friendsTimeout = setTimeout(() => {
      fetchWithRetry(
        `/api/profile/steam/friends?steamId=${user.steamId}`,
        (items) => setFriends(items as Friend[])
      );
    }, 500);

    // Fetch catalog value (total worth of games in library)
    fetch(`/api/profile/catalog-value?steamId=${user.steamId}`)
      .then((r) => r.json())
      .then((data) => {
        if (typeof data.totalValue === "number") setCatalogValue(data.totalValue);
      })
      .catch(() => {});

    return () => clearTimeout(friendsTimeout);
  }, [user.steamId]);

  // Fetch tab-specific data on demand when the user switches tabs.
  // Separate from the mount effect above so we don't block initial render with
  // heavyweight requests (e.g. per-game achievement fetches) until they are needed.
  useEffect(() => {
    if (activeTab === "games" && games === null && user.steamId) {
      setLoading(true);
      fetch(`/api/profile/steam/games?steamId=${user.steamId}`)
        .then((r) => r.json())
        .then((data) => setGames(data.games ?? []))
        .catch(() => setGames([]))
        .finally(() => setLoading(false));
    }
    if (activeTab === "friends" && friends === null && user.steamId) {
      setLoading(true);
      fetch(`/api/profile/steam/friends?steamId=${user.steamId}`)
        .then((r) => r.json())
        .then((data) => setFriends(data.friends ?? []))
        .catch(() => setFriends([]))
        .finally(() => setLoading(false));
    }
    if (activeTab === "achievements" && achievements === null && user.steamId && games) {
      setLoading(true);
      // Fetch achievements for top 5 most-played games
      const topGames = [...games]
        .sort((a, b) => b.playtime_forever - a.playtime_forever)
        .slice(0, 5);
      Promise.all(
        topGames.map((g) =>
          fetch(`/api/profile/steam/achievements?steamId=${user.steamId}&appId=${g.appid}`)
            .then((r) => r.json())
            .then((data) => data.result as GameAchievements | null)
            .catch(() => null)
        )
      )
        .then((results) => setAchievements(results.filter(Boolean) as GameAchievements[]))
        .catch(() => setAchievements([]))
        .finally(() => setLoading(false));
    }
    // Load games first if switching to achievements tab and games haven't loaded
    if (activeTab === "achievements" && games === null && user.steamId) {
      setLoading(true);
      fetch(`/api/profile/steam/games?steamId=${user.steamId}`)
        .then((r) => r.json())
        .then((data) => setGames(data.games ?? []))
        .catch(() => setGames([]))
        .finally(() => setLoading(false));
    }
  }, [activeTab, games, friends, achievements, user.steamId]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadError(null);
    const formData = new FormData();
    formData.append("avatar", file);

    try {
      const res = await fetch("/api/profile/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.avatarUrl) {
        setUser((prev) => ({ ...prev, profilePicture: data.avatarUrl }));
      } else {
        setUploadError("Upload failed. Please try again.");
      }
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleBioSave = async () => {
    setBioError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bio: bioText }),
      });
      if (res.ok) {
        setUser((prev) => ({ ...prev, bio: bioText }));
        setEditingBio(false);
      } else {
        setBioError("Failed to save bio. Please try again.");
      }
    } catch {
      setBioError("Failed to save bio. Please try again.");
    }
  };

  // Open game stats panel
  const handleGameClick = useCallback(
    async (game: OwnedGame) => {
      if (!user.steamId) return;

      setSelectedGame({ appid: game.appid, name: game.name });
      setGameStats(null);
      setLoadingStats(true);
      setFriendsWithGame([]);
      setLoadingFriendsWithGame(true);

      // Fetch user's stats and friends with game in parallel
      const statsPromise = fetch(
        `/api/profile/steam/game-stats?steamId=${user.steamId}&appId=${game.appid}`
      )
        .then((res) => res.json())
        .catch(() => null);

      const friendsPromise = fetch(
        `/api/profile/steam/friends-with-game?steamId=${user.steamId}&appId=${game.appid}`
      )
        .then((res) => res.json())
        .catch(() => ({ friends: [] }));

      const [statsData, friendsData] = await Promise.all([statsPromise, friendsPromise]);

      setGameStats(statsData);
      setLoadingStats(false);
      setFriendsWithGame(friendsData?.friends ?? []);
      setLoadingFriendsWithGame(false);
    },
    [user.steamId]
  );

  // Close panel
  const closePanel = useCallback(() => {
    setSelectedGame(null);
    setGameStats(null);
    setFriendsWithGame([]);
    setCompareFriend(null);
    setFriendStats(null);
  }, []);

  // Open comparison modal for a friend
  const handleFriendCompare = useCallback(
    async (friend: FriendWithGame) => {
      if (!selectedGame) return;

      setCompareFriend(friend);
      setFriendStats(null);
      setLoadingFriendStats(true);
      setShowAllComparison(false);

      try {
        const res = await fetch(
          `/api/profile/steam/friend-game-stats?friendSteamId=${friend.steamid}&appId=${selectedGame.appid}`
        );
        const data = await res.json();
        setFriendStats(data);
      } catch {
        setFriendStats(null);
      } finally {
        setLoadingFriendStats(false);
      }
    },
    [selectedGame]
  );

  // Close comparison modal
  const closeComparisonModal = useCallback(() => {
    setCompareFriend(null);
    setFriendStats(null);
  }, []);

  // Escape key to close panel/modal
  useEffect(() => {
    if (!selectedGame && !compareFriend) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // Close comparison modal first if open, otherwise close panel
        if (compareFriend) {
          closeComparisonModal();
        } else {
          closePanel();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [selectedGame, compareFriend, closePanel, closeComparisonModal]);

  // Move focus into the panel when it opens so keyboard and screen-reader users
  // don't have to manually Tab into it from wherever they were on the page.
  useEffect(() => {
    if (!selectedGame || !panelRef.current) return;

    // Focus the close button when panel opens
    const closeBtn = panelRef.current.querySelector("button");
    closeBtn?.focus();
  }, [selectedGame]);

  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: "Overview" },
    { key: "games", label: "Games" },
    { key: "achievements", label: "Achievements" },
    { key: "friends", label: "Friends" },
    { key: "activity", label: "Activity" },
  ];

  return (
    <main className={styles.profilePage}>
      {/* Profile Header */}
      <div className={styles.header}>
        <div className={styles.headerContent}>
          {/* Left Section: Avatar, Bio, and Reactions */}
          <div className={styles.leftSection}>
            {/* Avatar and Bio Container */}
            <div className={styles.profileInfoContainer}>
              <div className={styles.avatarSection}>
                <div className={styles.avatarWrapper}>
                  {user.profilePicture ? (
                    <Image
                      src={user.profilePicture}
                      alt={`${user.username}'s avatar`}
                      width={120}
                      height={120}
                      className={styles.avatar}
                      unoptimized
                    />
                  ) : (
                    <div className={styles.avatarPlaceholder}>
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {isOwnProfile && (
                    <>
                      <button
                        type="button"
                        className={styles.avatarUploadBtn}
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploading}
                        aria-label="Upload avatar"
                      >
                        {uploading ? "..." : "Edit"}
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        onChange={handleAvatarUpload}
                        className={styles.fileInput}
                        aria-hidden
                      />
                    </>
                  )}
                </div>
              </div>
              {uploadError && <p className={styles.errorText}>{uploadError}</p>}

              <div className={styles.userInfo}>
                <h1 className={styles.username}>{user.username}</h1>
                {user.steamId && (
                  <span className={styles.steamId}>Steam ID: {user.steamId}</span>
                )}
                <div className={styles.bioSection}>
                  {editingBio ? (
                    <div className={styles.bioEdit}>
                      <textarea
                        value={bioText}
                        onChange={(e) => setBioText(e.target.value)}
                        className={styles.bioTextarea}
                        maxLength={500}
                        placeholder="Tell others about yourself..."
                        rows={3}
                      />
                      <div className={styles.bioActions}>
                        <button
                          type="button"
                          className={styles.bioSaveBtn}
                          onClick={handleBioSave}
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          className={styles.bioCancelBtn}
                          onClick={() => {
                            setEditingBio(false);
                            setBioText(user.bio ?? "");
                            setBioError(null);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                      {bioError && <p className={styles.errorText}>{bioError}</p>}
                    </div>
                  ) : (
                    <div className={styles.bioDisplay}>
                      <p className={styles.bioText}>
                        {user.bio || (isOwnProfile ? "No bio yet." : "")}
                      </p>
                      {isOwnProfile && (
                        <button
                          type="button"
                          className={styles.bioEditBtn}
                          onClick={() => setEditingBio(true)}
                        >
                          {user.bio ? "Edit bio" : "Add bio"}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Reactions */}
            <div className={styles.profileReactions}>
              <ReactionPicker targetType="profile" targetId={user.id} />
            </div>
          </div>

          {/* Right Section: Stats */}
          <div className={styles.statsBar}>
            <div className={styles.stat}>
              <span className={styles.statValue}>{comments.length}</span>
              <span className={styles.statLabel}>Comments</span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statValue}>{reviews.length}</span>
              <span className={styles.statLabel}>Reviews</span>
            </div>
            {games && (
              <div className={styles.stat}>
                <span className={styles.statValue}>{games.length}</span>
                <span className={styles.statLabel}>Games</span>
              </div>
            )}
            {catalogValue !== null && games && games.length > 0 && (
              <div className={styles.stat} title="Total value of games in your library (based on catalog prices)">
                <span className={styles.statValue}>
                  {catalogValue === 0
                    ? "Free"
                    : `$${catalogValue.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`}
                </span>
                <span className={styles.statLabel}>Catalog Worth</span>
              </div>
            )}
            {friends && (
              <div className={styles.stat}>
                <span className={styles.statValue}>{friends.length}</span>
                <span className={styles.statLabel}>Friends</span>
              </div>
            )}          
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <nav className={styles.tabs} aria-label="Profile sections">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ""}`}
            onClick={() => setActiveTab(tab.key)}
            aria-current={activeTab === tab.key ? "page" : undefined}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Tab Content */}
      <div className={styles.tabContent}>
        {loading && <div className={styles.loader}>Loading...</div>}

        {/* Overview Tab */}
        {activeTab === "overview" && !loading && (
          <div className={styles.overviewTab}>
            <section className={styles.panel}>
              <h2 className={styles.panelTitle}>Recent Activity</h2>
              {comments.length === 0 && reviews.length === 0 ? (
                <p className={styles.emptyState}>No activity yet.</p>
              ) : (
                <div className={styles.activityList}>
                  {comments.slice(0, 5).map((c) => (
                    <div key={`c-${c.id}`} className={styles.activityItem}>
                      <Link href={`/games/${c.GameId}`} className={styles.activityGameLink}>
                        <Image
                          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${c.GameId}/header.jpg`}
                          alt={c.Game.name}
                          className={styles.activityGameImage}
                          width={460}
                          height={215}
                        />
                        <div className={styles.activityGameInfo}>
                          <span className={styles.activityGameName}>{c.Game.name}</span>
                          <span className={styles.activityBadge}>Comment</span>
                        </div>
                      </Link>
                      <p className={styles.activityText}>{c.comment}</p>
                    </div>
                  ))}
                  {reviews.slice(0, 5).map((r) => (
                    <div key={`r-${r.id}`} className={styles.activityItem}>
                      <Link href={`/games/${r.GameId}`} className={styles.activityGameLink}>
                        <Image
                          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${r.GameId}/header.jpg`}
                          alt={r.Game.name}
                          className={styles.activityGameImage}
                          width={460}
                          height={215}
                        />
                        <div className={styles.activityGameInfo}>
                          <span className={styles.activityGameName}>{r.Game.name}</span>
                          <span className={`${styles.activityBadge} ${r.review ? styles.positive : styles.negative}`}>
                            {r.review ? "Recommended" : "Not Recommended"}
                          </span>
                        </div>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {sortedGames && sortedGames.length > 0 && (
              <section className={styles.panel}>
                <h2 className={styles.panelTitle}>Top Games</h2>
                <div className={styles.gameGrid}>
                  {sortedGames
                    .slice(0, 6)
                    .map((g) => (
                      <Link
                        key={g.appid}
                        href={`/games/${g.appid}`}
                        className={styles.gameCard}
                      >
                        <Image
                          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg`}
                          alt={g.name}
                          className={styles.gameImage}
                          width={460}
                          height={215}
                        />
                        <div className={styles.gameInfo}>
                          <span className={styles.gameName}>{g.name}</span>
                          <span className={styles.gamePlaytime}>
                            {formatPlaytime(g.playtime_forever)}
                          </span>
                        </div>
                      </Link>
                    ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Games Tab */}
        {activeTab === "games" && !loading && (
          <div className={styles.gamesTab}>
            {!user.steamId ? (
              <p className={styles.emptyState}>No Steam account linked.</p>
            ) : games && games.length === 0 ? (
              <p className={styles.emptyState}>No games found. Profile may be private.</p>
            ) : sortedGames ? (
              <div className={styles.gameGrid}>
                {sortedGames
                  .map((g) => (
                    <button
                      key={g.appid}
                      type="button"
                      className={styles.gameCard}
                      onClick={() => handleGameClick(g)}
                    >
                      <Image
                        src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${g.appid}/header.jpg`}
                        alt={g.name}
                        className={styles.gameImage}
                        width={460}
                        height={215}
                      />
                      <div className={styles.gameInfo}>
                        <span className={styles.gameName}>{g.name}</span>
                        <span className={styles.gamePlaytime}>
                          {formatPlaytime(g.playtime_forever)}
                        </span>
                        {g.rtime_last_played ? (
                          <span className={styles.gameLastPlayed}>
                            Last played: {new Date(g.rtime_last_played * 1000).toLocaleDateString()}
                          </span>
                        ) : null}
                      </div>
                    </button>
                  ))}
              </div>
            ) : null}
          </div>
        )}

        {/* Achievements Tab */}
        {activeTab === "achievements" && !loading && (
          <div className={styles.achievementsTab}>
            {!user.steamId ? (
              <p className={styles.emptyState}>No Steam account linked.</p>
            ) : achievements && achievements.length === 0 ? (
              <p className={styles.emptyState}>No achievements found.</p>
            ) : achievements ? (
              achievements.map((game) => (
                <section key={game.gameName} className={styles.panel}>
                  <h2 className={styles.panelTitle}>{game.gameName}</h2>
                  <div className={styles.achievementProgress}>
                    <span>
                      {game.achievements.filter((a) => a.achieved).length} /{" "}
                      {game.achievements.length}
                    </span>
                    <div className={styles.progressBar}>
                      <div
                        className={styles.progressBarFill}
                        style={{
                          width: `${
                            (game.achievements.filter((a) => a.achieved).length /
                              game.achievements.length) *
                            100
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className={styles.achievementList}>
                    {game.achievements.slice(0, 10).map((ach) => (
                      <div
                        key={ach.apiname}
                        className={`${styles.achievementItem} ${ach.achieved ? styles.achieved : styles.locked}`}
                      >
                        {ach.icon && (
                          <Image
                            src={ach.achieved ? ach.icon : (ach.icongray ?? ach.icon)}
                            alt=""
                            className={styles.achievementIcon}
                            width={64}
                            height={64}
                          />
                        )}
                        <div className={styles.achievementInfo}>
                          <span className={styles.achievementName}>{ach.name}</span>
                          {ach.description && (
                            <span className={styles.achievementDesc}>
                              {ach.description}
                            </span>
                          )}
                        </div>
                        {ach.achieved && ach.unlocktime && (
                          <span className={styles.achievementDate}>
                            {new Date(ach.unlocktime * 1000).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              ))
            ) : (
              <p className={styles.emptyState}>Loading games first...</p>
            )}
          </div>
        )}

        {/* Friends Tab */}
        {activeTab === "friends" && !loading && (
          <div className={styles.friendsTab}>
            {!user.steamId ? (
              <p className={styles.emptyState}>No Steam account linked.</p>
            ) : friends && friends.length === 0 ? (
              <p className={styles.emptyState}>No friends found. Profile may be private.</p>
            ) : friends ? (
              <div className={styles.friendsGrid}>
                {friends.map((f) => {
                  // Steam's personastate field: 0 = Offline, 1 = Online, 2 = Busy,
                  // 3 = Away, 4 = Snooze, 5 = Looking to Trade, 6 = Looking to Play.
                  // Any value ≥ 1 means the user is reachable / shown as online.
                  const isOnline = typeof f.personastate === "number" && f.personastate >= 1;

                  return (
                    <a
                      key={f.steamid}
                      href={`https://steamcommunity.com/profiles/${f.steamid}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.friendCard}
                    >
                      {/* Avatar container with status indicator */}
                      <div className={styles.friendAvatarContainer}>
                        {f.avatarfull ? (
                          <Image
                            src={f.avatarfull}
                            alt=""
                            width={48}
                            height={48}
                            className={styles.friendAvatar}
                            unoptimized
                          />
                        ) : (
                          <div className={styles.friendAvatarPlaceholder}>?</div>
                        )}
                        {/* Status indicator always visible: green for online, grey for offline */}
                        <span
                          className={`${styles.statusIndicator} ${isOnline ? styles.statusOnline : styles.statusOffline}`}
                          aria-label={isOnline ? "Online" : "Offline"}
                          title={isOnline ? "Online" : "Offline"}
                        />
                      </div>
                      <div className={styles.friendInfo}>
                        <span className={styles.friendName}>
                          {f.personaname ?? f.steamid}
                        </span>
                        {/* Show online/last seen status when available */}
                        {isOnline ? (
                          <span className={styles.friendOnline}>Online</span>
                        ) : f.lastlogoff ? (
                          <span className={styles.friendLastSeen}>
                            Last seen {formatLastSeen(f.lastlogoff)}
                          </span>
                        ) : null}
                        {/* Always show "Friends since" date */}
                        <span className={styles.friendSince}>
                          Friends since{" "}
                          {new Date(f.friend_since * 1000).toLocaleDateString()}
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            ) : null}
          </div>
        )}

        {/* Activity Tab */}
        {activeTab === "activity" && !loading && (
          <div className={styles.activityTab}>
            {comments.length === 0 && reviews.length === 0 ? (
              <p className={styles.emptyState}>No activity yet.</p>
            ) : (
              <>
                {comments.length > 0 && (
                  <section className={styles.panel}>
                    <h2 className={styles.panelTitle}>Comments ({comments.length})</h2>
                    <div className={styles.activityList}>
                      {comments.map((c) => (
                        <div key={c.id} className={styles.activityItem}>
                          <Link href={`/games/${c.GameId}`} className={styles.activityGameLink}>
                            <Image
                              src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${c.GameId}/header.jpg`}
                              alt={c.Game.name}
                              className={styles.activityGameImage}
                              width={460}
                              height={215}
                            />
                            <span className={styles.activityGameName}>{c.Game.name}</span>
                          </Link>
                          <p className={styles.activityText}>{c.comment}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                {reviews.length > 0 && (
                  <section className={styles.panel}>
                    <h2 className={styles.panelTitle}>Reviews ({reviews.length})</h2>
                    <div className={styles.activityList}>
                      {reviews.map((r) => (
                        <div key={r.id} className={styles.activityItem}>
                          <Link href={`/games/${r.GameId}`} className={styles.activityGameLink}>
                            <Image
                              src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${r.GameId}/header.jpg`}
                              alt={r.Game.name}
                              className={styles.activityGameImage}
                              width={460}
                              height={215}
                            />
                            <div className={styles.activityGameInfo}>
                              <span className={styles.activityGameName}>{r.Game.name}</span>
                              <span className={`${styles.activityBadge} ${r.review ? styles.positive : styles.negative}`}>
                                {r.review ? "Recommended" : "Not Recommended"}
                              </span>
                            </div>
                          </Link>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Game Stats Slide-out Panel */}
      {selectedGame && (
        <>
          {/* Overlay backdrop */}
          <div
            className={styles.statsPanelOverlay}
            onClick={closePanel}
            aria-hidden="true"
          />

          {/* Panel */}
          <div
            ref={panelRef}
            className={styles.statsPanel}
            role="dialog"
            aria-modal="true"
            aria-labelledby="stats-panel-title"
          >
            {/* Header */}
            <div className={styles.statsPanelHeader}>
              <Image
                src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${selectedGame.appid}/header.jpg`}
                alt={selectedGame.name}
                className={styles.statsPanelGameImage}
                width={460}
                height={215}
              />
              <div className={styles.statsPanelHeaderContent}>
                <h2 id="stats-panel-title" className={styles.statsPanelTitle}>
                  {selectedGame.name}
                </h2>
                <button
                  type="button"
                  className={styles.statsPanelCloseBtn}
                  onClick={closePanel}
                  aria-label="Close panel"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Content */}
            <div className={styles.statsPanelContent}>
              {loadingStats ? (
                <div className={styles.statsPanelLoader}>
                  <div className={styles.statsPanelSpinner} />
                  <span>Loading stats...</span>
                </div>
              ) : gameStats ? (
                <>
                  {/* Achievements Section */}
                  {gameStats.achievements.length > 0 ? (
                    <div className={styles.statsPanelSection}>
                      <h3 className={styles.statsPanelSectionTitle}>
                        Achievements
                      </h3>

                      {/* Progress summary */}
                      <div className={styles.achievementSummary}>
                        <span className={styles.achievementSummaryText}>
                          <span className={styles.achievementSummaryCount}>
                            {gameStats.achievements.filter((a) => a.achieved).length}
                          </span>
                          {" / "}
                          <span className={styles.achievementSummaryCount}>
                            {gameStats.achievements.length}
                          </span>
                          {" unlocked"}
                        </span>
                        <div className={styles.achievementSummaryBar}>
                          <div
                            className={styles.achievementSummaryFill}
                            style={{
                              width: `${
                                (gameStats.achievements.filter((a) => a.achieved).length /
                                  gameStats.achievements.length) *
                                100
                              }%`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Achievement list */}
                      <div className={styles.achievementComparisonList}>
                        {gameStats.achievements
                          .sort((a, b) => {
                            // Unlocked achievements surface first so the user sees their progress
                            // immediately; within each group rarer achievements (lower %) come first
                            if (a.achieved !== b.achieved) return b.achieved ? 1 : -1;
                            return (a.globalPercent ?? 100) - (b.globalPercent ?? 100);
                          })
                          .slice(0, 20)
                          .map((ach) => (
                            <div
                              key={ach.apiname}
                              className={`${styles.achievementComparisonRow} ${
                                ach.achieved ? styles.achieved : styles.locked
                              }`}
                            >
                              {(ach.icon || ach.icongray) && (
                                <Image
                                  src={ach.achieved ? (ach.icon ?? "") : (ach.icongray ?? ach.icon ?? "")}
                                  alt=""
                                  width={40}
                                  height={40}
                                  className={styles.achievementComparisonIcon}
                                />
                              )}
                              <div className={styles.achievementComparisonInfo}>
                                <span className={styles.achievementComparisonName}>
                                  {ach.name}
                                </span>
                                {ach.description && (
                                  <span className={styles.achievementComparisonDesc}>
                                    {ach.description}
                                  </span>
                                )}
                              </div>
                              {typeof ach.globalPercent === "number" && (
                                <span className={styles.achievementComparisonGlobal}>
                                  {ach.globalPercent.toFixed(1)}%
                                </span>
                              )}
                            </div>
                          ))}
                      </div>
                    </div>
                  ) : (
                    <p className={styles.statsPanelEmpty}>
                      No achievements available for this game.
                    </p>
                  )}

                  {/* Friends Who Play Section */}
                  <div className={styles.statsPanelSection}>
                    <h3 className={styles.statsPanelSectionTitle}>
                      Friends Who Play {friendsWithGame.length > 0 && `(${friendsWithGame.length})`}
                    </h3>
                    {loadingFriendsWithGame ? (
                      <div className={styles.friendsWithGameLoading}>
                        <span>Checking friends...</span>
                      </div>
                    ) : friendsWithGame.length === 0 ? (
                      <p className={styles.statsPanelNote}>
                        No mutual friends play this game.
                      </p>
                    ) : (
                      <div className={styles.friendsWithGameList}>
                        {friendsWithGame.slice(0, 10).map((friend) => (
                          <button
                            key={friend.steamid}
                            type="button"
                            className={styles.friendWithGameCard}
                            onClick={() => handleFriendCompare(friend)}
                          >
                            {friend.avatarfull ? (
                              <Image
                                src={friend.avatarfull}
                                alt=""
                                width={40}
                                height={40}
                                className={styles.friendWithGameAvatar}
                                unoptimized
                              />
                            ) : (
                              <div className={styles.friendWithGameAvatarPlaceholder}>
                                {friend.personaname.charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className={styles.friendWithGameInfo}>
                              <span className={styles.friendWithGameName}>
                                {friend.personaname}
                              </span>
                              <span className={styles.friendWithGamePlaytime}>
                                {formatPlaytime(friend.playtimeMinutes)}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className={styles.statsPanelEmpty}>
                  Could not load game stats. The profile may be private.
                </p>
              )}
            </div>

            {/* Footer */}
            <div className={styles.statsPanelFooter}>
              <Link
                href={`/games/${selectedGame.appid}`}
                className={styles.statsPanelViewBtn}
              >
                View Game Details
              </Link>
            </div>
          </div>
        </>
      )}

      {/* Friend Comparison Modal */}
      {compareFriend && selectedGame && (
        <>
          {/* Modal overlay */}
          <div
            className={styles.comparisonModalOverlay}
            onClick={closeComparisonModal}
            aria-hidden="true"
          />

          {/* Modal */}
          <div
            ref={comparisonModalRef}
            className={styles.comparisonModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="comparison-modal-title"
          >
            {/* Header */}
            <div className={styles.comparisonModalHeader}>
              <h2 id="comparison-modal-title" className={styles.comparisonModalTitle}>
                Compare: {selectedGame.name}
              </h2>
              <button
                type="button"
                className={styles.comparisonModalCloseBtn}
                onClick={closeComparisonModal}
                aria-label="Close comparison"
              >
                ✕
              </button>
            </div>

            {/* User cards */}
            <div className={styles.comparisonUserCards}>
              <div className={styles.comparisonUserCard}>
                {user.profilePicture ? (
                  <Image
                    src={user.profilePicture}
                    alt=""
                    width={64}
                    height={64}
                    className={styles.comparisonUserAvatar}
                    unoptimized
                  />
                ) : (
                  <div className={styles.comparisonUserAvatarPlaceholder}>
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className={styles.comparisonUserName}>{user.username}</span>
                <span className={styles.comparisonUserLabel}>You</span>
              </div>

              <div className={styles.comparisonVs}>VS</div>

              <div className={styles.comparisonUserCard}>
                {compareFriend.avatarfull ? (
                  <Image
                    src={compareFriend.avatarfull}
                    alt=""
                    width={64}
                    height={64}
                    className={styles.comparisonUserAvatar}
                    unoptimized
                  />
                ) : (
                  <div className={styles.comparisonUserAvatarPlaceholder}>
                    {compareFriend.personaname.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className={styles.comparisonUserName}>{compareFriend.personaname}</span>
                <span className={styles.comparisonUserLabel}>Friend</span>
              </div>
            </div>

            {/* Content */}
            <div className={styles.comparisonModalContent}>
              {loadingFriendStats ? (
                <div className={styles.comparisonModalLoader}>
                  <div className={styles.statsPanelSpinner} />
                  <span>Loading comparison...</span>
                </div>
              ) : friendStats?.error ? (
                <p className={styles.comparisonModalEmpty}>{friendStats.error}</p>
              ) : friendStats && gameStats ? (
                <>
                  {/* Achievements Comparison */}
                  {gameStats.achievements.length > 0 && (
                    <div className={styles.comparisonSection}>
                      <h3 className={styles.comparisonSectionTitle}>Achievements</h3>
                      <div className={styles.comparisonSummaryRow}>
                        <div className={styles.comparisonSummaryItem}>
                          <span className={styles.comparisonSummaryValue}>
                            {gameStats.achievements.filter((a) => a.achieved).length}
                          </span>
                          <span className={styles.comparisonSummaryLabel}>
                            / {gameStats.achievements.length}
                          </span>
                        </div>
                        <span className={styles.comparisonSummaryVs}>vs</span>
                        <div className={styles.comparisonSummaryItem}>
                          <span className={styles.comparisonSummaryValue}>
                            {friendStats.achievements.filter((a) => a.achieved).length}
                          </span>
                          <span className={styles.comparisonSummaryLabel}>
                            / {friendStats.achievements.length}
                          </span>
                        </div>
                      </div>

                      <div className={styles.comparisonTable}>
                        <div className={styles.comparisonTableHeader}>
                          <span className={styles.comparisonTableHeaderCell}>Achievement</span>
                          <span className={styles.comparisonTableHeaderCell}>You</span>
                          <span className={styles.comparisonTableHeaderCell}>Friend</span>
                          <span className={styles.comparisonTableHeaderCell}>Global</span>
                        </div>
                        {gameStats.achievements
                          .map((userAch) => ({
                            userAch,
                            friendAch: friendStats.achievements.find(
                              (a) => a.apiname === userAch.apiname
                            ),
                          }))
                          .sort(({ userAch: a, friendAch: fa }, { userAch: b, friendAch: fb }) => {
                            // Two-level sort:
                            // 1. Achievements unlocked by either player surface first so the
                            //    most relevant rows are visible without scrolling.
                            // 2. Within each group, sort by ascending globalPercent so rarer
                            //    (lower %) achievements appear before common ones.
                            const aUnlocked = a.achieved || !!fa?.achieved ? 1 : 0;
                            const bUnlocked = b.achieved || !!fb?.achieved ? 1 : 0;
                            if (bUnlocked !== aUnlocked) return bUnlocked - aUnlocked;
                            return (a.globalPercent ?? 100) - (b.globalPercent ?? 100);
                          })
                          .slice(0, showAllComparison ? undefined : 20)
                          .map(({ userAch, friendAch }) => (
                              <div key={userAch.apiname} className={styles.comparisonTableRow}>
                                <div className={styles.comparisonTableAchievement}>
                                  {(userAch.icon || userAch.icongray) && (
                                    <Image
                                      src={
                                        userAch.achieved || friendAch?.achieved
                                          ? (userAch.icon ?? "")
                                          : (userAch.icongray ?? userAch.icon ?? "")
                                      }
                                      alt=""
                                      width={32}
                                      height={32}
                                      className={styles.comparisonTableIcon}
                                    />
                                  )}
                                  <span className={styles.comparisonTableAchName}>
                                    {userAch.name}
                                  </span>
                                </div>
                                <span
                                  className={`${styles.comparisonTableCell} ${
                                    userAch.achieved ? styles.achieved : styles.notAchieved
                                  }`}
                                >
                                  {userAch.achieved ? "✓" : "✗"}
                                </span>
                                <span
                                  className={`${styles.comparisonTableCell} ${
                                    friendAch?.achieved ? styles.achieved : styles.notAchieved
                                  }`}
                                >
                                  {friendAch?.achieved ? "✓" : "✗"}
                                </span>
                                <span className={styles.comparisonTableCell}>
                                  {typeof userAch.globalPercent === "number"
                                    ? `${userAch.globalPercent.toFixed(1)}%`
                                    : "-"}
                                </span>
                              </div>
                            ))}
                      </div>
                      {gameStats.achievements.length > 20 && (
                        <button
                          type="button"
                          className={styles.showMoreBtn}
                          onClick={() => setShowAllComparison((prev) => !prev)}
                        >
                          {showAllComparison
                            ? "Show less"
                            : `Show all ${gameStats.achievements.length} achievements`}
                        </button>
                      )}
                    </div>
                  )}

                </>
              ) : (
                <p className={styles.comparisonModalEmpty}>
                  Could not load comparison data.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
