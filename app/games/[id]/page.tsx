import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import GameDescription from "@/app/components/games/GameDescription";
import FriendsPlayingSidebar from "@/app/components/games/FriendsPlayingSidebar";
import { getGame, getSimilarGames, getBundlesForGame, getPlayerProgress, getFriendsPlayingGame, getOwnPlaytime } from "@/lib/game-data";
import { getSession } from "@/lib/session";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function GamePage({ params }: PageProps) {
  const { id } = await params;
  const gameId = parseInt(id, 10);
  if (isNaN(gameId)) notFound();

  const cookieStore = await cookies();
  const currency = cookieStore.get("currency")?.value;

  const game = await getGame(gameId, currency);
  if (!game) notFound();

  const session = await getSession();
  const [similarGames, bundles, playerProgress, friendsPlaying, ownPlaytime] = await Promise.all([
    getSimilarGames(gameId, game.genres, game.categories, game.publisher, game.developers, 8, game.name),
    getBundlesForGame(gameId, currency),
    session.steamId ? getPlayerProgress(session.steamId, gameId) : Promise.resolve(null),
    session.steamId ? getFriendsPlayingGame(session.steamId, gameId) : Promise.resolve([]),
    session.steamId ? getOwnPlaytime(session.steamId, gameId) : Promise.resolve(null),
  ]);

  return (
    <div
      className={styles['page-wrapper']}
      {...(game.libraryHeroImage && {
        style: { ["--library-hero-url" as string]: `url(${game.libraryHeroImage})` },
        "data-has-hero": true,
      })}
    >
      <main className={styles.main}>
        <div className={styles['content-grid']}>
          <div className={styles['main-content']}>
            <GameDescription
              game={game}
              similarGames={similarGames}
              bundles={bundles}
              playerProgress={playerProgress ?? undefined}
              ownPlaytimeMinutes={ownPlaytime ?? undefined}
            />
          </div>
          {session.steamId && (
            <aside className={styles.sidebar}>
              <FriendsPlayingSidebar friendsPlaying={friendsPlaying} gameName={game.name} />
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
