/**
 * Shared game types. GameCardData matches teammate's GameCard props.
 * Teammate's GameCard should link to: href={`/games/${game.id}`}
 */
export interface GameCardData {
  id: number;
  image: string;
}

export interface GameDetails {
  id: number;
  name: string;
  releaseDate: string;
  price: number;
  /** Formatted price with currency symbol (e.g. "CDN$ 51.99", "Free") */
  priceFormatted?: string;
  /** Discount percentage when on sale (e.g. 50 for -50%) */
  discountPercent?: number;
  /** Original price formatted when discounted */
  initialFormatted?: string;
  desc: string;
  developers: string[];
  publisher: string;
  categories: string[];
  genres: string[];
  linux: boolean;
  image?: string;
  /** Library Hero image URL (3840×1240) for full-page background */
  libraryHeroImage?: string;
  /** Site review enjoyment percentage (0–100) */
  reviewEnjoyment?: number;
  /** Number of reviews for reviewEnjoyment */
  reviewCount?: number;
  /** Current active players in-game */
  activePlayerCount?: number;
  /** Average playtime in minutes (from SteamSpy, all players) */
  averagePlaytimeMinutes?: number;
  /** Average playtime in minutes (from SteamSpy, last 2 weeks) */
  average2WeeksMinutes?: number;
}

export interface SimilarGame {
  id: number;
  name: string;
  image: string;
}

export interface GameBundle {
  packageId: number;
  name: string;
  headerImage: string;
  /** Games in this bundle */
  apps: { id: number; name: string }[];
  price: number;
  priceFormatted: string;
  initialFormatted?: string;
  discountPercent?: number;
  /** e.g. "Save on all 2 items!" */
  saveText?: string;
  /** When set, use this URL instead of /sub/{packageId}/ (for /bundle/ IDs) */
  storeUrl?: string;
}

export interface PlayerAchievement {
  apiname: string;
  name: string;
  description: string;
  achieved: boolean;
  unlocktime?: number;
  icon?: string;
  icongray?: string;
}

export interface PlayerProgress {
  totalAchievements: number;
  unlockedCount: number;
  achievements: PlayerAchievement[];
}

export interface FriendPlayingGame {
  steamId: string;
  personaName: string;
  avatarUrl?: string;
  playtimeMinutes?: number;
}

export interface FriendPredictionResult {
  steamId: string;
  personaName: string;
  avatarUrl?: string;
  /** True when the friend's Steam library is private and no data could be fetched. */
  isPrivate: boolean;
  /**
   * Expected playtime in minutes from genre-matched games in their Steam library only (weighted
   * median by tag overlap on titles we have in our catalog). Null if their library is private or
   * there are no matches.
   */
  predictedMinutes: number | null;
  /** Actual playtime for this game in minutes. Null = private or doesn't own. */
  actualMinutes: number | null;
  ownsGame: boolean;
  /**
   * (actual − predicted) / predicted × 100.
   * Only when they own the game, have recorded playtime, and we have a prediction (not for private / not owned).
   */
  exceedancePercent: number | null;
  /** How many genre-matched games were used to compute the prediction. */
  genreMatchCount: number;
}
