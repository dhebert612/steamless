"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import type { GameDetails, SimilarGame, GameBundle, PlayerProgress } from "@/lib/game-types";
import { GameComments } from "./GameComments";
import { ReviewProvider, useReviewContext } from "./ReviewContext";
import styles from "./GameDescription.module.css";
import { GameReview } from "./GameReview";
import { ReactionPicker } from "../reaction/ReactionPicker";
import { useSessionUser } from "@/app/components/providers/SessionProvider";
import GamePlaytimeChart from "./GamePlaytimeChart";

const DESC_PREVIEW_WORDS = 50;

interface GameDescriptionProps {
  game: GameDetails;
  similarGames?: SimilarGame[];
  bundles?: GameBundle[];
  /** Only present when user is logged in via Steam */
  playerProgress?: PlayerProgress;
  /** Your playtime in minutes (when logged in via Steam) */
  ownPlaytimeMinutes?: number;
}

function truncateByWords(text: string, maxWords: number): { preview: string; full: string; hasMore: boolean } {
  const words = text.trim().split(/\s+/);
  const full = words.join(" ");
  if (words.length <= maxWords) return { preview: full, full, hasMore: false };
  const preview = words.slice(0, maxWords).join(" ") + "…";
  return { preview, full, hasMore: true };
}

function DescriptionParagraphs({ text }: { text: string }) {
  const blocks = text.split(/\n\n+/).filter(Boolean);
  return (
    <>
      {blocks.map((block, i) => (
        <p key={i} className={styles['desc-para']}>
          {block}
        </p>
      ))}
    </>
  );
}

const ACHIEVEMENTS_PREVIEW_COUNT = 5;

/** Image with fallback when Steam CDN returns 404 (e.g. unreleased games) */
function HeroImage({
  src,
  alt,
  fallback,
  className,
}: {
  src: string;
  alt: string;
  fallback: string;
  className?: string;
}) {
  const [error, setError] = useState(false);
  if (error) {
    return <span className={styles['placeholder-text']}>{fallback}</span>;
  }
  return (
    <Image
      src={src}
      alt={alt}
      className={className ?? styles['game-image']}
      width={460}
      height={215}
      onError={() => setError(true)}
    />
  );
}

/** Bundle thumbnail with fallback when Steam CDN returns 404 */
function BundleGameThumb({ appId, appName }: { appId: number; appName: string }) {
  const [error, setError] = useState(false);
  const displayName = appName || `Game ${appId}`;
  return (
    <Link href={`/games/${appId}`} className={styles['bundle-game-thumb']}>
      {error ? (
        <span className={styles['bundle-game-placeholder']} title={displayName}>
          {displayName}
        </span>
      ) : (
        <Image
          src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/library_600x900.jpg`}
          alt={displayName}
          width={460}
          height={215}
          onError={() => setError(true)}
        />
      )}
    </Link>
  );
}

/** Similar game card with image fallback when Steam CDN returns 404 */
function SimilarGameCard({ id, name}: { id: number; name: string }) {
  const [error, setError] = useState(false);
  return (
    <Link href={`/games/${id}`} className={styles['similar-card']}>
      <div className={styles['similar-image']}>
        {error ? (
          <span className={styles['similar-image-placeholder']} title={name}>
            {name}
          </span>
        ) : (
          <Image src={`https://cdn.cloudflare.steamstatic.com/steam/apps/${id}/header.jpg`} alt="" width={460} height={215} onError={() => setError(true)} />
        )}
      </div>
      <span className={styles['similar-name']}>{name}</span>
    </Link>
  );
}

function formatPlaytime(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function enjoymentEmoji(pct?: number | null): { emoji: string; label: string } {
  if (pct == null || Number.isNaN(pct)) return { emoji: "😶", label: "No reviews" };
  if (pct >= 80) return { emoji: "😁", label: "Very positive" };
  if (pct >= 60) return { emoji: "🙂", label: "Mostly positive" };
  if (pct >= 40) return { emoji: "😐", label: "Mixed" };
  if (pct >= 20) return { emoji: "😕", label: "Mostly negative" };
  return { emoji: "😠", label: "Very negative" };
}

export default function GameDescription({ game, similarGames = [], bundles = [], playerProgress, ownPlaytimeMinutes }: GameDescriptionProps) {
  return (
    <ReviewProvider
      initialEnjoyment={game.reviewEnjoyment}
      initialCount={game.reviewCount ?? 0}
    >
      <GameDescriptionInner
        game={game}
        similarGames={similarGames}
        bundles={bundles}
        playerProgress={playerProgress}
        ownPlaytimeMinutes={ownPlaytimeMinutes}
      />
    </ReviewProvider>
  );
}

function GameDescriptionInner({ game, similarGames = [], bundles = [], playerProgress, ownPlaytimeMinutes }: GameDescriptionProps) {
  const [descExpanded, setDescExpanded] = useState(false);
  const [achievementsModalOpen, setAchievementsModalOpen] = useState(false);
  const { preview, full, hasMore } = truncateByWords(game.desc, DESC_PREVIEW_WORDS);
  const { stats } = useReviewContext();
  const { user } = useSessionUser();
  const userId = user?.userId ?? null;
  const viewAllBtnRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const hasOpenedModal = useRef(false);

  useEffect(() => {
    if (!achievementsModalOpen) {
      if (hasOpenedModal.current) viewAllBtnRef.current?.focus();
      return;
    }

    hasOpenedModal.current = true;
    const modal = modalRef.current;
    if (!modal) return;

    const focusableEls = Array.from(
      modal.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    );
    const first = focusableEls[0];
    const last = focusableEls[focusableEls.length - 1];
    first?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAchievementsModalOpen(false);
        return;
      }
      if (e.key === "Tab" && focusableEls.length > 0) {
        if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
          e.preventDefault();
          (e.shiftKey ? last : first)?.focus();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [achievementsModalOpen]);

  return (
    <article className={styles['game-description']}>
      {/* Hero with Library Hero background + framed image + info */}
      <div
        className={styles['hero-with-background']}
        {...(game.libraryHeroImage && {
          style: { ["--library-hero-url" as string]: `url(${game.libraryHeroImage})` },
          "data-has-hero": true,
        })}
      >
        <div className={styles.hero}>
          <div className={styles['hero-image']} aria-label="Game image placeholder">
            {game.image ? (
              <HeroImage src={game.image} alt={game.name} fallback="Game artwork" />
            ) : (
              <span className={styles['placeholder-text']}>Game artwork</span>
            )}
          </div>
          <div className={styles['hero-info']}>
            <div className={styles['title-row']}>
              <h1 className={styles.title}>{game.name}</h1>
              <GameReview gameId={game.id} userId={userId}></GameReview>
            </div>
            <div className={styles.meta}>
              <span className={styles.release}>Release: {game.releaseDate}</span>
              {game.linux && (
                <span className={styles.badge} aria-label="Linux supported">
                  Linux
                </span>
              )}
            </div>
            <div className={styles['price-row']}>
              {game.discountPercent != null && game.discountPercent > 0 && (
                <span className={styles['discount-badge']}>-{game.discountPercent}%</span>
              )}
              {game.initialFormatted && (
                <span className={styles['original-price']}>{game.initialFormatted}</span>
              )}
              <h3 className={styles.price}>
                {game.priceFormatted ?? (game.price != null ? `$${game.price.toFixed(2)}` : 'Free')}
              </h3>
            </div>
            <div className={styles['reaction-row']}>
              <ReactionPicker targetType="game" targetId={game.id} />
            </div>
            <dl className={styles.details}>
              {game.developers.length > 0 && (
                <>
                  <dt>Developer</dt>
                  <dd>{game.developers.join(", ")}</dd>
                </>
              )}
              {game.publisher && (
                <>
                  <dt>Publisher</dt>
                  <dd>{game.publisher}</dd>
                </>
              )}
            </dl>

            <div className={styles.metrics}>
              <div className={styles['metric-card']}>
                <span className={styles['metric-icon']} aria-hidden>
                  {enjoymentEmoji(stats.reviewEnjoyment).emoji}
                </span>
                <div className={styles['metric-value']}>
                  {stats.reviewEnjoyment != null ? (
                    <>
                      <span className={styles['metric-number']}>{stats.reviewEnjoyment.toFixed(1)}%</span>
                      <span className={styles['metric-label']}>
                        {stats.reviewCount != null
                          ? stats.reviewCount >= 1_000_000
                            ? `${(stats.reviewCount / 1_000_000).toFixed(2)} M reviews`
                            : stats.reviewCount >= 1_000
                              ? `${(stats.reviewCount / 1_000).toFixed(1)}K reviews`
                              : `${stats.reviewCount} reviews`
                          : "reviews"}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className={styles['metric-number']}>—</span>
                      <span className={styles['metric-label']}>Review</span>
                    </>
                  )}
                </div>
              </div>
              <div className={styles['metric-card']}>
                <div className={styles['metric-value']}>
                  {game.activePlayerCount != null ? (
                    <>
                      <span className={styles['metric-number']}>
                        {game.activePlayerCount.toLocaleString()}
                      </span>
                      <span className={styles['metric-label']}>In-Game</span>
                    </>
                  ) : (
                    <>
                      <span className={styles['metric-number']}>—</span>
                      <span className={styles['metric-label']}>Active players</span>
                    </>
                  )}
                </div>
              </div>
              {game.averagePlaytimeMinutes != null && game.averagePlaytimeMinutes > 0 && (
                <div className={styles['metric-card']}>
                  <span className={styles['metric-icon']} aria-hidden>📊</span>
                  <div className={styles['metric-value']}>
                    <span className={styles['metric-number']}>
                      {formatPlaytime(game.averagePlaytimeMinutes)}
                    </span>
                    <span className={styles['metric-label']}>Avg. playtime</span>
                  </div>
                </div>
              )}
              {ownPlaytimeMinutes != null && ownPlaytimeMinutes >= 0 && (
                <div className={styles['metric-card']}>
                  <span className={styles['metric-icon']} aria-hidden>⏱</span>
                  <div className={styles['metric-value']}>
                    <span className={styles['metric-number']}>
                      {formatPlaytime(ownPlaytimeMinutes)}
                    </span>
                    <span className={styles['metric-label']}>Your playtime</span>
                  </div>
                </div>
              )}
            </div>

            <a
              href={`https://store.steampowered.com/app/${game.id}`}
              className={styles['play-now-btn']}
            >
              Play Now!
            </a>
          </div>
        </div>
      </div>

      {/* Main content */}
      <div className={styles.content}>
        <section className={styles['about-section']}>
          <h2 className={styles['section-title']}>About</h2>
          <div className={styles['desc-wrapper']}>
            <div className={styles['desc-content']}>
              <DescriptionParagraphs text={descExpanded ? full : preview} />
            </div>
            {hasMore && (
              <button
                type="button"
                className={styles['read-more-btn']}
                onClick={() => setDescExpanded((e) => !e)}
                aria-expanded={descExpanded}
              >
                {descExpanded ? "Show less" : "Read more"}
              </button>
            )}
          </div>
        </section>

        {/* Your Progress - only shown when logged in via Steam */}
        {playerProgress && (
          <section className={styles['progress-section']}>
            <h2 className={styles['section-title']}>Your progress</h2>
            <div className={styles['progress-summary']}>
              <span className={styles['progress-count']}>
                {playerProgress.unlockedCount} / {playerProgress.totalAchievements} achievements
              </span>
              <div className={styles['progress-bar']}>
                <div
                  className={styles['progress-bar-fill']}
                  style={{
                    width: playerProgress.totalAchievements > 0
                      ? `${(playerProgress.unlockedCount / playerProgress.totalAchievements) * 100}%`
                      : "0%",
                  }}
                />
              </div>
            </div>
            <div className={styles['achievements-preview']}>
              {playerProgress.achievements.slice(0, ACHIEVEMENTS_PREVIEW_COUNT).map((ach) => {
                const icon = ach.achieved ? ach.icon : ach.icongray ?? ach.icon;
                const iconUrl = icon
                  ? icon.startsWith("http")
                    ? icon
                    : `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${game.id}/library_600x900.jpg}`
                  : null;
                return (
                  <div
                    key={ach.apiname}
                    className={styles['achievement-card']}
                    data-achieved={ach.achieved}
                  >
                    <div className={styles['achievement-icon']}>
                      {iconUrl ? (
                        <Image
                          src={iconUrl}
                          alt=""
                          width={64}
                          height={64}
                          className={ach.achieved ? undefined : styles['achievement-icon-gray']}
                        />
                      ) : (
                        <span className={styles['achievement-icon-placeholder']} aria-hidden>
                          {ach.achieved ? "✓" : "○"}
                        </span>
                      )}
                    </div>
                    <div className={styles['achievement-info']}>
                      <span className={styles['achievement-name']}>{ach.name}</span>
                      {ach.description && (
                        <span className={styles['achievement-desc']}>{ach.description}</span>
                      )}
                      {ach.achieved && ach.unlocktime && (
                        <span className={styles['achievement-unlock']}>
                          Unlocked {new Date(ach.unlocktime * 1000).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              ref={viewAllBtnRef}
              type="button"
              className={styles['view-all-achievements-btn']}
              onClick={() => setAchievementsModalOpen(true)}
            >
              View all
            </button>
          </section>
        )}

        {/* Achievements modal */}
        {playerProgress && achievementsModalOpen && (
          <div
            className={styles['achievements-modal-overlay']}
            onClick={() => setAchievementsModalOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="achievements-modal-title"
          >
            <div
              ref={modalRef}
              className={styles['achievements-modal']}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles['achievements-modal-header']}>
                <div className={styles['achievements-modal-title-row']}>
                  {game.image && (
                    <Image src={game.image} alt="" width={460} height={215} className={styles['achievements-modal-game-img']} />
                  )}
                  <h2 id="achievements-modal-title" className={styles['achievements-modal-title']}>
                    {game.name}
                  </h2>
                </div>
                <button
                  type="button"
                  className={styles['achievements-modal-close']}
                  onClick={() => setAchievementsModalOpen(false)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
              <div className={styles['achievements-modal-progress']}>
                <span className={styles['achievements-modal-progress-text']}>
                  {playerProgress.unlockedCount} of {playerProgress.totalAchievements} achievements earned
                </span>
                <span className={styles['achievements-modal-progress-pct']}>
                  ({playerProgress.totalAchievements > 0
                    ? Math.round((playerProgress.unlockedCount / playerProgress.totalAchievements) * 100)
                    : 0}%)
                </span>
                <div className={styles['progress-bar']}>
                  <div
                    className={styles['progress-bar-fill']}
                    style={{
                      width: playerProgress.totalAchievements > 0
                        ? `${(playerProgress.unlockedCount / playerProgress.totalAchievements) * 100}%`
                        : "0%",
                    }}
                  />
                </div>
              </div>
              <div className={styles['achievements-modal-list']}>
                {playerProgress.achievements.map((ach) => {
                  const icon = ach.achieved ? ach.icon : ach.icongray ?? ach.icon;
                  const iconUrl = icon
                    ? icon.startsWith("http")
                      ? icon
                      : `https://cdn.cloudflare.steamstatic.com/steamcommunity/public/images/apps/${game.id}/library_600x900.jpg}`
                    : null;
                  return (
                    <div
                      key={ach.apiname}
                      className={styles['achievement-modal-row']}
                      data-achieved={ach.achieved}
                    >
                      <div className={styles['achievement-icon']}>
                        {iconUrl ? (
                          <Image
                            src={iconUrl}
                            alt=""
                            width={64}
                            height={64}
                            className={ach.achieved ? undefined : styles['achievement-icon-gray']}
                          />
                        ) : (
                          <span className={styles['achievement-icon-placeholder']} aria-hidden>
                            {ach.achieved ? "✓" : "○"}
                          </span>
                        )}
                      </div>
                      <div className={styles['achievement-modal-info']}>
                        <span className={styles['achievement-name']}>{ach.name}</span>
                        {ach.description && (
                          <span className={styles['achievement-desc']}>{ach.description}</span>
                        )}
                      </div>
                      {ach.achieved && ach.unlocktime && (
                        <span className={styles['achievement-modal-unlock']}>
                          Unlocked {new Date(ach.unlocktime * 1000).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className={styles['tags-section']}>
          {game.genres.length > 0 && (
            <div className={styles['tag-group']}>
              <span className={styles['tag-group-label']}>Genres</span>
              <ul className={styles.tags}>
                {game.genres.map((genre) => (
                  <li key={genre}>{genre}</li>
                ))}
              </ul>
            </div>
          )}
          {game.categories.length > 0 && (
            <div className={styles['tag-group']}>
              <span className={styles['tag-group-label']}>Features</span>
              <ul className={styles.tags}>
                {game.categories.map((cat) => (
                  <li key={cat}>{cat}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Playtime Charts */}
        <section className={styles['charts-section']}>
          <h2 className={styles['section-title']}>Playtime Prediction</h2>
          <GamePlaytimeChart gameId={game.id} ownPlaytimeMinutes={ownPlaytimeMinutes} />
        </section>

        {/* Reviews & Comments */}
        <GameComments gameId={game.id} />

        {/* Bundles */}
        {bundles.length > 0 && (
          <section className={styles['bundles-section']}>
            <h2 className={styles['section-title']}>Bundles</h2>
            <div className={styles['bundles-list']}>
              {bundles.map((bundle) => (
                <div key={bundle.packageId} className={styles['bundle-card']}>
                  <h3 className={styles['bundle-title']}>Buy {bundle.name}</h3>
                  {bundle.saveText && (
                    <p className={styles['bundle-save-text']}>{bundle.saveText}</p>
                  )}
                  {bundle.apps.length > 0 && (
                    <div className={styles['bundle-games']}>
                      {[...bundle.apps]
                        .sort((a, b) => (a.id === game.id ? -1 : b.id === game.id ? 1 : 0))
                        .slice(0, 4)
                        .map((app) => (
                          <BundleGameThumb key={app.id} appId={app.id} appName={app.name} />
                        ))}
                    </div>
                  )}
                  <div className={styles['bundle-footer']}>
                    <div className={styles['bundle-pricing']}>
                      {bundle.discountPercent != null && bundle.discountPercent > 0 && (
                        <span className={styles['bundle-discount']}>-{bundle.discountPercent}%</span>
                      )}
                      {bundle.initialFormatted && (
                        <span className={styles['bundle-original-price']}>{bundle.initialFormatted}</span>
                      )}
                      <span className={styles['bundle-price']}>{bundle.priceFormatted}</span>
                    </div>
                    <a
                      href={bundle.storeUrl ?? `https://store.steampowered.com/sub/${bundle.packageId}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles['bundle-steam-btn']}
                    >
                      View on Steam
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Similar games */}
        {similarGames.length > 0 && (
          <section className={styles['similar-section']}>
            <h2 className={styles['section-title']}>Similar games</h2>
            <div className={styles['similar-grid']}>
              {similarGames.map((sg) => (
                <SimilarGameCard key={sg.id} id={sg.id} name={sg.name} />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
