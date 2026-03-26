"use client";

import { useState, useEffect } from "react";
import PersonalVsSteamSpyChart from "@/app/components/compare/PersonalVsSteamSpyChart";
import GenreDistributionChart from "@/app/components/compare/GenreDistributionChart";
import ValueScoreChart from "@/app/components/compare/ValueScoreChart";
import FriendsPlaytimeChart from "@/app/components/compare/FriendsPlaytimeChart";
import MyPlaytimeByGenreChart from "@/app/components/compare/MyPlaytimeByGenreChart";
import PricePlaytimeChart from "@/app/components/compare/PricePlaytimeChart";
import BacklogAgeChart from "@/app/components/compare/BacklogAgeChart";
import { useSessionUser } from "@/app/components/providers/SessionProvider";
import type { PersonalVsSteamSpyEntry } from "@/app/api/compare/personal-vs-steamspy/route";
import type { GenreCount } from "@/lib/crud";
import type { FriendsPlaytimeEntry } from "@/app/api/compare/friends-playtime/route";
import type { MyPlaytimeByGenreEntry } from "@/app/api/compare/my-playtime-by-genre/route";
import type { MyValueGameEntry } from "@/app/api/compare/my-value-games/route";
import type { PricePlaytimeEntry } from "@/app/api/compare/price-playtime/route";
import type { BacklogAgeEntry } from "@/app/api/compare/backlog-age/route";
import styles from "./page.module.css";

type PlaytimeUnit = "minutes" | "hours" | "days";

export default function ComparePage() {
  const [personalData, setPersonalData] = useState<PersonalVsSteamSpyEntry[] | null>(null);
  const [friendsData, setFriendsData] = useState<{
    entries: FriendsPlaytimeEntry[];
    gameName: string | null;
  } | null>(null);
  const [myPlaytimeByGenre, setMyPlaytimeByGenre] = useState<MyPlaytimeByGenreEntry[] | null>(null);
  const [yourLibraryGenreDist, setYourLibraryGenreDist] = useState<GenreCount[] | null>(null);
  const [myValueGames, setMyValueGames] = useState<MyValueGameEntry[] | null>(null);
  const [friendsGenre, setFriendsGenre] = useState<GenreCount[] | null>(null);
  const [pricePlaytime, setPricePlaytime] = useState<PricePlaytimeEntry[] | null>(null);
  const [backlogAge, setBacklogAge] = useState<BacklogAgeEntry[] | null>(null);
  const [ownedGames, setOwnedGames] = useState<
    { appId: number; name: string; playtimeMinutes: number }[]
  >([]);
  const [ownedGamesLoaded, setOwnedGamesLoaded] = useState(false);
  const [selectedGameId, setSelectedGameId] = useState<number | null>(null);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  const { user } = useSessionUser();
  const [myGenreUnit, setMyGenreUnit] = useState<PlaytimeUnit>("hours");
  const [personalVsSteamSpyUnit, setPersonalVsSteamSpyUnit] = useState<PlaytimeUnit>("hours");
  const [friendsPlaytimeUnit, setFriendsPlaytimeUnit] = useState<PlaytimeUnit>("hours");

  useEffect(() => {
    async function checkAuthAndFetchPersonal() {
      const loggedIn = !!user?.steamId;
      setIsLoggedIn(loggedIn);

      if (!loggedIn) {
        setLoading(false);
        return;
      }

      try {
        const [
          personalRes,
          ownedRes,
          myGenreRes,
          yourLibGenreRes,
          myValueRes,
          friendsGenreRes,
          pricePlaytimeRes,
          backlogRes,
        ] = await Promise.all([
          fetch("/api/compare/personal-vs-steamspy"),
          fetch("/api/compare/owned-games"),
          fetch("/api/compare/my-playtime-by-genre"),
          fetch("/api/compare/your-library-genre-distribution"),
          fetch("/api/compare/my-value-games"),
          fetch("/api/compare/friends-genre"),
          fetch("/api/compare/price-playtime"),
          fetch("/api/compare/backlog-age"),
        ]);

        if (personalRes.ok) {
          const personalJson = await personalRes.json();
          setPersonalData(Array.isArray(personalJson) ? personalJson : []);
        }
        if (ownedRes.ok) {
          const { games } = await ownedRes.json();
          setOwnedGames(games ?? []);
          if (games?.length > 0) {
            setSelectedGameId((prev) => (prev === null ? games[0].appId : prev));
          }
          setOwnedGamesLoaded(true);
        } else {
          setOwnedGamesLoaded(true);
        }
        if (myGenreRes.ok) {
          const json = await myGenreRes.json();
          setMyPlaytimeByGenre(Array.isArray(json) ? json : []);
        }
        if (yourLibGenreRes.ok) {
          const json = await yourLibGenreRes.json();
          setYourLibraryGenreDist(Array.isArray(json) ? json : []);
        }
        if (myValueRes.ok) {
          const json = await myValueRes.json();
          setMyValueGames(Array.isArray(json) ? json : []);
        }
        if (friendsGenreRes.ok) {
          const json = await friendsGenreRes.json();
          setFriendsGenre(Array.isArray(json) ? json : []);
        }
        if (pricePlaytimeRes.ok) {
          const json = await pricePlaytimeRes.json();
          setPricePlaytime(Array.isArray(json) ? json : []);
        }
        if (backlogRes.ok) {
          const json = await backlogRes.json();
          setBacklogAge(Array.isArray(json) ? json : []);
        }
      } catch {
        setOwnedGamesLoaded(true);
      } finally {
        setLoading(false);
      }
    }
    checkAuthAndFetchPersonal();
  }, [user?.steamId]);
  useEffect(() => {
    if (!isLoggedIn || selectedGameId === null) return;

    let cancelled = false;
    setFriendsLoading(true);
    setFriendsData(null);

    fetch(`/api/compare/friends-playtime?gameId=${selectedGameId}`)
      .then((res) => (res.ok ? res.json() : { entries: [], gameName: null }))
      .then((json) => {
        if (!cancelled) {
          setFriendsData({
            entries: json.entries ?? [],
            gameName: json.gameName ?? null,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setFriendsData({ entries: [], gameName: null });
      })
      .finally(() => {
        if (!cancelled) setFriendsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, selectedGameId]);

  return (
    <div className={styles['compare-page']}>
      <h1 className={styles.title}>Compare</h1>
      <p className={styles.subtitle}>
        Compare your library, playtime, and friends with Steam data
      </p>

      {loading && (
        <>
          {[...Array(4)].map((_, i) => (
            <div key={i} className={styles['skeleton-section']}>
              <div className={styles['skeleton-heading']} />
              <div className={styles['skeleton-desc']} />
              <div className={styles['skeleton-chart']} />
            </div>
          ))}
        </>
      )}

      {!loading && (
        <>
          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Genre distribution
            </h2>
            <p className={styles['chart-desc']}>
              Your library vs your friends&apos; games owned by genre.
            </p>
            {isLoggedIn === false ? (
              <p className={styles['sign-in-prompt']}>
                Sign in with Steam to see your library genre distribution.
              </p>
            ) : yourLibraryGenreDist !== null || friendsGenre !== null ? (
              <div className={styles['charts-side-by-side']}>
                <div className={styles['chart-half']}>
                  <h3 className={styles['chart-half-title']}>Your library</h3>
                  {yourLibraryGenreDist !== null && yourLibraryGenreDist.length > 0 ? (
                    <GenreDistributionChart data={yourLibraryGenreDist} />
                  ) : yourLibraryGenreDist !== null ? (
                    <p className={styles.status}>No genre data for your library.</p>
                  ) : (
                    <p className={styles.status}>Loading…</p>
                  )}
                </div>
                <div className={styles['chart-half']}>
                  <h3 className={styles['chart-half-title']}>Friends&apos; genres</h3>
                  {friendsGenre !== null && friendsGenre.length > 0 ? (
                    <GenreDistributionChart data={friendsGenre} />
                  ) : friendsGenre !== null ? (
                    <p className={styles.status}>No friends or no playtime data.</p>
                  ) : (
                    <p className={styles.status}>Loading…</p>
                  )}
                </div>
              </div>
            ) : (
              <p className={styles.status}>Loading…</p>
            )}
          </section>

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Top value games (hours per dollar)
            </h2>
            <p className={styles['chart-desc']}>
              Your owned games ranked by your actual playtime ÷ price.
            </p>
            {isLoggedIn === false ? (
              <p className={styles['sign-in-prompt']}>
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
              <p className={styles.status}>
                No paid games with playtime in your library.
              </p>
            ) : (
              <p className={styles.status}>Loading…</p>
            )}
          </section>

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Your playtime by genre
            </h2>
            <p className={styles['chart-desc']}>
              Where your playtime goes across genres. Games with multiple genres count toward each.
            </p>
            <div className={styles['unit-selector']}>
              <label htmlFor="my-genre-unit-select" className={styles['game-selector-label']}>
                Display unit
              </label>
              <select
                id="my-genre-unit-select"
                value={myGenreUnit}
                onChange={(e) => setMyGenreUnit(e.target.value as PlaytimeUnit)}
                className={styles['game-select']}
                aria-label="Display your playtime by genre values in"
              >
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
            {isLoggedIn === false ? (
              <p className={styles['sign-in-prompt']}>
                Sign in with Steam to see your playtime by genre.
              </p>
            ) : myPlaytimeByGenre !== null && myPlaytimeByGenre.length > 0 ? (
              <MyPlaytimeByGenreChart data={myPlaytimeByGenre} unit={myGenreUnit} />
            ) : myPlaytimeByGenre !== null ? (
              <p className={styles.status}>
                No playtime data in your library, or games not in our catalog.
              </p>
            ) : (
              <p className={styles.status}>Loading…</p>
            )}
          </section>

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Price vs playtime
            </h2>
            <p className={styles['chart-desc']}>
              Your games: price (x) vs playtime in hours (y). Zoom to explore. Do you play expensive games more?
            </p>
            {isLoggedIn === false ? (
              <p className={styles['sign-in-prompt']}>
                Sign in with Steam to see your price vs playtime.
              </p>
            ) : pricePlaytime !== null && pricePlaytime.length > 0 ? (
              <PricePlaytimeChart data={pricePlaytime} />
            ) : pricePlaytime !== null ? (
              <p className={styles.status}>
                No playtime data in your library.
              </p>
            ) : (
              <p className={styles.status}>Loading…</p>
            )}
          </section>

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Catalog age
            </h2>
            <p className={styles['chart-desc']}>
              Games in your library by release year. See how your backlog is distributed over time.
            </p>
            {isLoggedIn === false ? (
              <p className={styles['sign-in-prompt']}>
                Sign in with Steam to see your backlog by year.
              </p>
            ) : backlogAge !== null && backlogAge.length > 0 ? (
              <BacklogAgeChart data={backlogAge} />
            ) : backlogAge !== null ? (
              <p className={styles.status}>
                No release date data for your library.
              </p>
            ) : (
              <p className={styles.status}>Loading…</p>
            )}
          </section>

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Your playtime vs SteamSpy average
            </h2>
            <div className={styles['unit-selector']}>
              <label htmlFor="personal-vs-steamspy-unit-select" className={styles['game-selector-label']}>
                Display unit
              </label>
              <select
                id="personal-vs-steamspy-unit-select"
                value={personalVsSteamSpyUnit}
                onChange={(e) => setPersonalVsSteamSpyUnit(e.target.value as PlaytimeUnit)}
                className={styles['game-select']}
                aria-label="Display your playtime vs SteamSpy average values in"
              >
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
            {isLoggedIn === false ? (
              <p className={styles['sign-in-prompt']}>
                Sign in with Steam to compare your playtime with the average.
              </p>
            ) : personalData !== null && personalData.length > 0 ? (
              <PersonalVsSteamSpyChart data={personalData} unit={personalVsSteamSpyUnit} />
            ) : personalData !== null ? (
              <p className={styles.status}>
                No games with playtime in your library.
              </p>
            ) : (
              <p className={styles.status}>Loading...</p>
            )}
          </section>

          <section className={styles['chart-section']}>
            <h2 className={styles['section-title']}>
              Friends&apos; playtime
            </h2>
            <p className={styles['chart-desc']}>
              Compare your playtime with friends for any game in your library.
            </p>
            <div className={styles['unit-selector']}>
              <label htmlFor="friends-playtime-unit-select" className={styles['game-selector-label']}>
                Display unit
              </label>
              <select
                id="friends-playtime-unit-select"
                value={friendsPlaytimeUnit}
                onChange={(e) => setFriendsPlaytimeUnit(e.target.value as PlaytimeUnit)}
                className={styles['game-select']}
                aria-label="Display friends playtime values in"
              >
                <option value="minutes">Minutes</option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
            {isLoggedIn === false ? (
              <p className={styles['sign-in-prompt']}>
                Sign in with Steam to see how you compare with friends.
              </p>
            ) : !ownedGamesLoaded ? (
              <p className={styles.status}>Loading your library…</p>
            ) : ownedGames.length === 0 ? (
              <p className={styles.status}>
                No games with playtime in your library.
              </p>
            ) : (
              <>
                <div className={styles['game-selector']}>
                  <label htmlFor="friends-game-select" className={styles['game-selector-label']}>
                    Select game
                  </label>
                  <select
                    id="friends-game-select"
                    value={selectedGameId ?? ""}
                    onChange={(e) => setSelectedGameId(parseInt(e.target.value, 10))}
                    className={styles['game-select']}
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
        </>
      )}
    </div>
  );
}
