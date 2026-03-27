"use client";

import { useState, useEffect } from "react";
import PersonalVsSteamSpyChart from "@/app/components/compare/PersonalVsSteamSpyChart";
import GenreDistributionChart from "@/app/components/compare/GenreDistributionChart";
import ValueScoreChart from "@/app/components/compare/ValueScoreChart";
import FriendsPlaytimeChart from "@/app/components/compare/FriendsPlaytimeChart";
import MyPlaytimeByGenreChart from "@/app/components/compare/MyPlaytimeByGenreChart";
import PricePlaytimeChart from "@/app/components/compare/PricePlaytimeChart";
import BacklogAgeChart from "@/app/components/compare/BacklogAgeChart";
import type { PersonalVsSteamSpyEntry } from "@/app/api/compare/personal-vs-steamspy/route";
import type { GenreCount } from "@/lib/crud";
import type { FriendsPlaytimeEntry } from "@/app/api/compare/friends-playtime/route";
import type { MyPlaytimeByGenreEntry } from "@/app/api/compare/my-playtime-by-genre/route";
import type { MyValueGameEntry } from "@/app/api/compare/my-value-games/route";
import type { PricePlaytimeEntry } from "@/app/api/compare/price-playtime/route";
import type { BacklogAgeEntry } from "@/app/api/compare/backlog-age/route";
import styles from "./page.module.css";

type PlaytimeUnit = "minutes" | "hours" | "days";

interface Props {
  /** Resolved server-side — true/false/null means unknown (not logged in check yet). */
  isLoggedIn: boolean;
  /** Phase 1 data pre-fetched on the server. */
  initialYourLibGenre: GenreCount[];
  initialFriendsGenre: GenreCount[];
}

export default function ComparePageClient({
  isLoggedIn,
  initialYourLibGenre,
  initialFriendsGenre,
}: Props) {
  const [personalData, setPersonalData] = useState<PersonalVsSteamSpyEntry[] | null>(null);
  const [friendsData, setFriendsData] = useState<{
    entries: FriendsPlaytimeEntry[];
    gameName: string | null;
    forGameId: number;
  } | null>(null);
  const [myPlaytimeByGenre, setMyPlaytimeByGenre] = useState<MyPlaytimeByGenreEntry[] | null>(null);
  // Phase 1 data seeded from server props — no loading state needed
  const [yourLibraryGenreDist, setYourLibraryGenreDist] = useState<GenreCount[]>(initialYourLibGenre);
  const [myValueGames, setMyValueGames] = useState<MyValueGameEntry[] | null>(null);
  const [friendsGenre, setFriendsGenre] = useState<GenreCount[]>(initialFriendsGenre);
  const [pricePlaytime, setPricePlaytime] = useState<PricePlaytimeEntry[] | null>(null);
  const [backlogAge, setBacklogAge] = useState<BacklogAgeEntry[] | null>(null);
  const [ownedGames, setOwnedGames] = useState<
    { appId: number; name: string; playtimeMinutes: number }[]
  >([]);
  const [ownedGamesLoaded, setOwnedGamesLoaded] = useState(false);
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);
  const [myGenreUnit, setMyGenreUnit] = useState<PlaytimeUnit>("hours");
  const [personalVsSteamSpyUnit, setPersonalVsSteamSpyUnit] = useState<PlaytimeUnit>("hours");
  const [friendsPlaytimeUnit, setFriendsPlaytimeUnit] = useState<PlaytimeUnit>("hours");

  // Phase 2 — fire all remaining fetches immediately on mount (Phase 1 already done server-side)
  useEffect(() => {
    if (!isLoggedIn) return;

    fetch("/api/compare/my-value-games")
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setMyValueGames(Array.isArray(json) ? json : []))
      .catch(() => setMyValueGames([]));

    fetch("/api/compare/my-playtime-by-genre")
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setMyPlaytimeByGenre(Array.isArray(json) ? json : []))
      .catch(() => setMyPlaytimeByGenre([]));

    fetch("/api/compare/price-playtime")
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setPricePlaytime(Array.isArray(json) ? json : []))
      .catch(() => setPricePlaytime([]));

    fetch("/api/compare/backlog-age")
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setBacklogAge(Array.isArray(json) ? json : []))
      .catch(() => setBacklogAge([]));

    fetch("/api/compare/personal-vs-steamspy")
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setPersonalData(Array.isArray(json) ? json : []))
      .catch(() => setPersonalData([]));

    fetch("/api/compare/owned-games")
      .then((res) => (res.ok ? res.json() : { games: [] }))
      .then(({ games }) => {
        setOwnedGames(games ?? []);
        if (games?.length > 0) {
          setSelectedGameId((prev) => (prev === null ? games[0].appId : prev));
        }
        setOwnedGamesLoaded(true);
      })
      .catch(() => setOwnedGamesLoaded(true));
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn || selectedGameId === null) return;

    let cancelled = false;
    const gameId = selectedGameId;

    fetch(`/api/compare/friends-playtime?gameId=${gameId}`)
      .then((res) => (res.ok ? res.json() : { entries: [], gameName: null }))
      .then((json) => {
        if (!cancelled) {
          setFriendsData({
            entries: json.entries ?? [],
            gameName: json.gameName ?? null,
            forGameId: gameId,
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFriendsData({ entries: [], gameName: null, forGameId: gameId });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, selectedGameId]);

  const friendsLoading =
    selectedGameId !== null &&
    (friendsData === null || friendsData.forGameId !== selectedGameId);

  // Keep genre dist in sync if the server passed empty arrays but client-side refresh returns data
  useEffect(() => {
    if (!isLoggedIn || initialYourLibGenre.length > 0) return;
    fetch("/api/compare/your-library-genre-distribution")
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setYourLibraryGenreDist(Array.isArray(json) ? json : []))
      .catch(() => {});
  }, [isLoggedIn, initialYourLibGenre.length]);

  useEffect(() => {
    if (!isLoggedIn || initialFriendsGenre.length > 0) return;
    fetch("/api/compare/friends-genre")
      .then((res) => (res.ok ? res.json() : []))
      .then((json) => setFriendsGenre(Array.isArray(json) ? json : []))
      .catch(() => {});
  }, [isLoggedIn, initialFriendsGenre.length]);

  return (
    <div className={styles["compare-page"]}>
      <h1 className={styles.title}>Compare</h1>
      <p className={styles.subtitle}>
        Compare your library, playtime, and friends with Steam data
      </p>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Genre distribution</h2>
        <p className={styles["chart-desc"]}>
          Your library vs your friends&apos; games owned by genre.
        </p>
        {!isLoggedIn ? (
          <p className={styles["sign-in-prompt"]}>
            Sign in with Steam to see your library genre distribution.
          </p>
        ) : (
          <div className={styles["charts-side-by-side"]}>
            <div className={styles["chart-half"]}>
              <h3 className={styles["chart-half-title"]}>Your library</h3>
              {yourLibraryGenreDist.length > 0 ? (
                <GenreDistributionChart data={yourLibraryGenreDist} />
              ) : (
                <p className={styles.status}>No genre data for your library.</p>
              )}
            </div>
            <div className={styles["chart-half"]}>
              <h3 className={styles["chart-half-title"]}>Friends&apos; genres</h3>
              {friendsGenre.length > 0 ? (
                <GenreDistributionChart data={friendsGenre} />
              ) : (
                <p className={styles.status}>No friends or no playtime data.</p>
              )}
            </div>
          </div>
        )}
      </section>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Top value games (hours per dollar)</h2>
        <p className={styles["chart-desc"]}>
          Your owned games ranked by your actual playtime ÷ price.
        </p>
        {!isLoggedIn ? (
          <p className={styles["sign-in-prompt"]}>
            Sign in with Steam to see your best value games.
          </p>
        ) : myValueGames !== null && myValueGames.length > 0 ? (
          <ValueScoreChart
            data={myValueGames.map((g) => ({
              appId: g.appId,
              name: g.name,
              priceDollars: g.priceDollars,
              averagePlaytimeMinutes: g.playtimeMinutes,
              hoursPerDollar: g.hoursPerDollar,
            }))}
          />
        ) : myValueGames !== null ? (
          <p className={styles.status}>No paid games with playtime in your library.</p>
        ) : (
          <p className={styles.status}>Loading…</p>
        )}
      </section>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Your playtime by genre</h2>
        <p className={styles["chart-desc"]}>
          Where your playtime goes across genres. Games with multiple genres count toward each.
        </p>
        <div className={styles["unit-selector"]}>
          <label htmlFor="my-genre-unit-select" className={styles["game-selector-label"]}>
            Display unit
          </label>
          <select
            id="my-genre-unit-select"
            value={myGenreUnit}
            onChange={(e) => setMyGenreUnit(e.target.value as PlaytimeUnit)}
            className={styles["game-select"]}
            aria-label="Display your playtime by genre values in"
          >
            <option value="minutes">Minutes</option>
            <option value="hours">Hours</option>
            <option value="days">Days</option>
          </select>
        </div>
        {!isLoggedIn ? (
          <p className={styles["sign-in-prompt"]}>
            Sign in with Steam to see your playtime by genre.
          </p>
        ) : myPlaytimeByGenre !== null && myPlaytimeByGenre.length > 0 ? (
          <MyPlaytimeByGenreChart data={myPlaytimeByGenre} unit={myGenreUnit} />
        ) : myPlaytimeByGenre !== null ? (
          <p className={styles.status}>No playtime data in your library, or games not in our catalog.</p>
        ) : (
          <p className={styles.status}>Loading…</p>
        )}
      </section>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Price vs playtime</h2>
        <p className={styles["chart-desc"]}>
          Your games: price (x) vs playtime in hours (y). Zoom to explore. Do you play expensive games more?
        </p>
        {!isLoggedIn ? (
          <p className={styles["sign-in-prompt"]}>
            Sign in with Steam to see your price vs playtime.
          </p>
        ) : pricePlaytime !== null && pricePlaytime.length > 0 ? (
          <PricePlaytimeChart data={pricePlaytime} />
        ) : pricePlaytime !== null ? (
          <p className={styles.status}>No playtime data in your library.</p>
        ) : (
          <p className={styles.status}>Loading…</p>
        )}
      </section>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Backlog age</h2>
        <p className={styles["chart-desc"]}>
          Games in your library by release year. See how your backlog is distributed over time.
        </p>
        {!isLoggedIn ? (
          <p className={styles["sign-in-prompt"]}>
            Sign in with Steam to see your backlog by year.
          </p>
        ) : backlogAge !== null && backlogAge.length > 0 ? (
          <BacklogAgeChart data={backlogAge} />
        ) : backlogAge !== null ? (
          <p className={styles.status}>No release date data for your library.</p>
        ) : (
          <p className={styles.status}>Loading…</p>
        )}
      </section>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Your playtime vs SteamSpy average</h2>
        <div className={styles["unit-selector"]}>
          <label htmlFor="personal-vs-steamspy-unit-select" className={styles["game-selector-label"]}>
            Display unit
          </label>
          <select
            id="personal-vs-steamspy-unit-select"
            value={personalVsSteamSpyUnit}
            onChange={(e) => setPersonalVsSteamSpyUnit(e.target.value as PlaytimeUnit)}
            className={styles["game-select"]}
            aria-label="Display your playtime vs SteamSpy average values in"
          >
            <option value="minutes">Minutes</option>
            <option value="hours">Hours</option>
            <option value="days">Days</option>
          </select>
        </div>
        {!isLoggedIn ? (
          <p className={styles["sign-in-prompt"]}>
            Sign in with Steam to compare your playtime with the average.
          </p>
        ) : personalData !== null && personalData.length > 0 ? (
          <PersonalVsSteamSpyChart data={personalData} unit={personalVsSteamSpyUnit} />
        ) : personalData !== null ? (
          <p className={styles.status}>No games with playtime in your library.</p>
        ) : (
          <p className={styles.status}>Loading...</p>
        )}
      </section>

      <section className={styles["chart-section"]}>
        <h2 className={styles["section-title"]}>Friends&apos; playtime</h2>
        <p className={styles["chart-desc"]}>
          Compare your playtime with friends for any game in your library.
        </p>
        <div className={styles["unit-selector"]}>
          <label htmlFor="friends-playtime-unit-select" className={styles["game-selector-label"]}>
            Display unit
          </label>
          <select
            id="friends-playtime-unit-select"
            value={friendsPlaytimeUnit}
            onChange={(e) => setFriendsPlaytimeUnit(e.target.value as PlaytimeUnit)}
            className={styles["game-select"]}
            aria-label="Display friends playtime values in"
          >
            <option value="minutes">Minutes</option>
            <option value="hours">Hours</option>
            <option value="days">Days</option>
          </select>
        </div>
        {!isLoggedIn ? (
          <p className={styles["sign-in-prompt"]}>
            Sign in with Steam to see how you compare with friends.
          </p>
        ) : !ownedGamesLoaded ? (
          <p className={styles.status}>Loading your library…</p>
        ) : ownedGames.length === 0 ? (
          <p className={styles.status}>No games with playtime in your library.</p>
        ) : (
          <>
            <div className={styles["game-selector"]}>
              <label htmlFor="friends-game-select" className={styles["game-selector-label"]}>
                Select game
              </label>
              <select
                id="friends-game-select"
                value={selectedGameId ?? ""}
                onChange={(e) => setSelectedGameId(parseInt(e.target.value, 10))}
                className={styles["game-select"]}
                aria-label="Select a game to compare playtime with friends"
              >
                {ownedGames.map((g) => (
                  <option key={g.appId} value={g.appId}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
            {friendsLoading ? (
              <p className={styles.status}>Loading playtime data…</p>
            ) : friendsData !== null && friendsData.entries.length > 0 ? (
              <FriendsPlaytimeChart
                data={friendsData.entries}
                gameName={friendsData.gameName}
                unit={friendsPlaytimeUnit}
              />
            ) : friendsData !== null ? (
              <p className={styles.status}>
                No friends own this game, or you have no playtime in it.
              </p>
            ) : null}
          </>
        )}
      </section>
    </div>
  );
}
