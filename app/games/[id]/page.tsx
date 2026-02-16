import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import GameDescription from "@/app/components/games/GameDescription";
import { getGame, getSimilarGames, getBundlesForGame, getPlayerProgress } from "@/lib/game-data";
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
  const [similarGames, bundles, playerProgress] = await Promise.all([
    getSimilarGames(gameId, game.genres, game.publisher),
    getBundlesForGame(gameId, currency),
    session.steamId ? getPlayerProgress(session.steamId, gameId) : Promise.resolve(null),
  ]);

  return (
    <div
      className={styles.pageWrapper}
      {...(game.libraryHeroImage && {
        style: { ["--library-hero-url" as string]: `url(${game.libraryHeroImage})` },
        "data-has-hero": true,
      })}
    >
      <main className={styles.main}>
        <GameDescription game={game} similarGames={similarGames} bundles={bundles} playerProgress={playerProgress ?? undefined} />
      </main>
    </div>
  );
}
