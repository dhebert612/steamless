import { getFriendsPredictions } from "./friends-prediction";

jest.mock("./steam-api", () => ({
  getSteamFriendList: jest.fn(),
  getSteamOwnedGames: jest.fn(),
}));

jest.mock("./crud", () => ({
  getGenresAndCategoriesForGames: jest.fn(),
}));

import { getSteamFriendList, getSteamOwnedGames } from "./steam-api";
import { getGenresAndCategoriesForGames } from "./crud";

const mockGetFriendList = getSteamFriendList as jest.MockedFunction<
  typeof getSteamFriendList
>;
const mockGetOwnedGames = getSteamOwnedGames as jest.MockedFunction<
  typeof getSteamOwnedGames
>;
const mockGetMeta = getGenresAndCategoriesForGames as jest.MockedFunction<
  typeof getGenresAndCategoriesForGames
>;

/** Target game on the page */
const TARGET_APP = 1000;
/** Logged-in user's Steam id (only used for getFriendList) */
const VIEWER_STEAM = "76561198000000000";

function owned(
  appid: number,
  minutes: number,
  name = `Game ${appid}`
): { appid: number; name: string; playtime_forever: number; img_icon_url: string } {
  return {
    appid,
    name,
    playtime_forever: minutes,
    img_icon_url: "",
  };
}

describe("getFriendsPredictions", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns empty array when friend list is null", async () => {
    mockGetFriendList.mockResolvedValue(null);
    const out = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action"], []);
    expect(out).toEqual([]);
  });

  it("returns empty array when friend list is empty", async () => {
    mockGetFriendList.mockResolvedValue([]);
    const out = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action"], []);
    expect(out).toEqual([]);
  });

  it("marks friend private when GetOwnedGames returns null", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "1", personaname: "Secret", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue(null);
    mockGetMeta.mockResolvedValue(new Map());

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["RPG"], []);

    expect(row.isPrivate).toBe(true);
    expect(row.predictedMinutes).toBeNull();
    expect(row.genreMatchCount).toBe(0);
    expect(row.ownsGame).toBe(false);
  });

  it("returns null prediction when no catalog meta exists for played games", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "2", personaname: "NoMeta", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([owned(2001, 120)]);
    mockGetMeta.mockResolvedValue(new Map());

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["Action", "RPG"],
      ["Single-player"]
    );

    expect(row.isPrivate).toBe(false);
    expect(row.predictedMinutes).toBeNull();
    expect(row.genreMatchCount).toBe(0);
  });

  it("predicts from weighted median of genre-matched library playtime only (no external averages)", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "3", personaname: "Player", relationship: "friend", friend_since: 0 },
    ]);
    // Two similar games: same broad overlap as target (Action + RPG)
    mockGetOwnedGames.mockResolvedValue([
      owned(3001, 100),
      owned(3002, 200),
      owned(3003, 300),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(3001, { genres: ["Action", "RPG"], categories: ["Single-player"] });
    meta.set(3002, { genres: ["Action", "RPG"], categories: ["Single-player"] });
    meta.set(3003, { genres: ["Action", "RPG"], categories: ["Single-player"] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["Action", "RPG"],
      ["Single-player"]
    );

    expect(row.genreMatchCount).toBe(3);
    // Equal weights → weighted median crosses half at the middle playtime
    expect(row.predictedMinutes).toBe(200);
  });

  it("excludes the target app from the prediction pool", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "4", personaname: "Owner", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(TARGET_APP, 5000),
      owned(4001, 200),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(4001, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.actualMinutes).toBe(5000);
    expect(row.ownsGame).toBe(true);
    expect(row.predictedMinutes).toBe(200);
    expect(row.genreMatchCount).toBe(1);
  });

  it("ignores games under MIN_PLAYTIME_FOR_PREDICTION minutes", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "5", personaname: "Casual", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(5001, 30),
      owned(5002, 120),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(5001, { genres: ["Action", "RPG"], categories: [] });
    meta.set(5002, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.genreMatchCount).toBe(1);
    expect(row.predictedMinutes).toBe(120);
  });

  it("computes exceedance when actual playtime exists and prediction exists", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "6", personaname: "Grinder", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(TARGET_APP, 300),
      owned(6001, 100),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(6001, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.predictedMinutes).toBe(100);
    expect(row.actualMinutes).toBe(300);
    expect(row.exceedancePercent).toBe(200);
  });

  it("filters weak broad-only overlap when target has two broad genres (Stardew-like RPG only)", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "7", personaname: "MP", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([owned(7001, 5000)]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(7001, {
      genres: ["Simulation", "RPG"],
      categories: ["Single-player", "Multi-player"],
    });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["Action", "RPG"],
      ["Single-player"]
    );

    expect(row.predictedMinutes).toBeNull();
    expect(row.genreMatchCount).toBe(0);
  });

  it("sorts friends with prediction + played above played without prediction", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "a", personaname: "Zed", relationship: "friend", friend_since: 0 },
      { steamid: "b", personaname: "Amy", relationship: "friend", friend_since: 0 },
    ]);

    mockGetOwnedGames.mockImplementation(async (sid: string) => {
      if (sid === "a") {
        return [
          owned(TARGET_APP, 100),
          owned(8001, 60),
        ];
      }
      return [
        owned(TARGET_APP, 400),
        owned(8002, 100),
      ];
    });

    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8001, { genres: ["Action", "RPG"], categories: [] });
    meta.set(8002, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const rows = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    const amy = rows.find((r) => r.steamId === "b")!;
    const zed = rows.find((r) => r.steamId === "a")!;
    expect(amy.exceedancePercent).toBe(300);
    // Predicted 60m vs actual 100m → +67%
    expect(zed.exceedancePercent).toBe(67);
    expect(rows[0].steamId).toBe("b");
    expect(rows[1].steamId).toBe("a");
  });

  it("calls getGenresAndCategoriesForGames only with played app ids excluding target", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "9", personaname: "X", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(TARGET_APP, 60),
      owned(9001, 60),
    ]);
    mockGetMeta.mockResolvedValue(new Map());

    await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action"], []);

    expect(mockGetMeta).toHaveBeenCalledWith([9001]);
  });

  it("passes viewer steamId to getSteamFriendList", async () => {
    mockGetFriendList.mockResolvedValue([]);
    await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action"], []);
    expect(mockGetFriendList).toHaveBeenCalledWith(VIEWER_STEAM);
    expect(mockGetFriendList).toHaveBeenCalledTimes(1);
  });

  /** Kills mutants: threshold off-by-one (`< 60` vs `<= 60`), or wrong constant. */
  it("includes games at exactly 60 minutes and excludes 59 minutes", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "b60", personaname: "Boundary", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(6001, 59),
      owned(6002, 60),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(6001, { genres: ["Action", "RPG"], categories: [] });
    meta.set(6002, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.genreMatchCount).toBe(1);
    expect(row.predictedMinutes).toBe(60);
  });

  /**
   * Kills mutants: arithmetic mean (~91.8), unweighted median (55), or ignoring weights.
   * Weighted median must land on the high playtime because it carries most cumulative weight.
   */
  it("uses weighted median (not mean or unweighted median) when weights differ", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "w", personaname: "Weighted", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(7001, 10),
      owned(7002, 100),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(7001, { genres: ["Action", "RPG"], categories: [] });
    meta.set(7002, {
      genres: ["Action", "RPG"],
      categories: ["souls-like"],
    });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["Action", "RPG"],
      ["souls-like"]
    );

    expect(row.predictedMinutes).toBe(100);
  });

  it("treats empty owned-games array as public-but-empty (not private)", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "e", personaname: "EmptyLib", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([]);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action"], []);

    expect(row.isPrivate).toBe(false);
    expect(row.predictedMinutes).toBeNull();
    expect(row.genreMatchCount).toBe(0);
  });

  it("only processes first MAX_FRIENDS (40) friends for API and result rows", async () => {
    const fortyOne = Array.from({ length: 41 }, (_, i) => ({
      steamid: `f${i}`,
      personaname: `U${i}`,
      relationship: "friend" as const,
      friend_since: 0,
    }));
    mockGetFriendList.mockResolvedValue(fortyOne);
    mockGetOwnedGames.mockResolvedValue([]);
    mockGetMeta.mockResolvedValue(new Map());

    const rows = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action"], []);

    expect(mockGetOwnedGames).toHaveBeenCalledTimes(40);
    expect(rows).toHaveLength(40);
  });

  it("reports negative exceedance when actual is below prediction", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "neg", personaname: "Casual", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(TARGET_APP, 40),
      owned(8501, 100),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8501, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.predictedMinutes).toBe(100);
    expect(row.exceedancePercent).toBe(-60);
  });

  it("does not compute exceedance when friend owns target but has zero playtime", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "z", personaname: "Backlog", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(TARGET_APP, 0),
      owned(8601, 120),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8601, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.ownsGame).toBe(true);
    expect(row.actualMinutes).toBe(0);
    expect(row.predictedMinutes).toBe(120);
    expect(row.exceedancePercent).toBeNull();
  });

  /** Requires specific-tag overlap path when target has niche categories. */
  it("matches on specific shared category even with only one overlapping broad genre", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "spec", personaname: "Niche", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([owned(8701, 333)]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8701, { genres: ["RPG"], categories: ["souls-like"] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["Action", "RPG"],
      ["souls-like"]
    );

    expect(row.genreMatchCount).toBe(1);
    expect(row.predictedMinutes).toBe(333);
  });

  /**
   * Mutation killers: duplicate IDs in `allPlayedIds` (wrong Set), or calling getMeta per friend.
   * Both friends share one played catalog id — DB must be queried once with a single id.
   */
  it("deduplicates catalog app ids across all friends for one getGenresAndCategoriesForGames call", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "dupA", personaname: "Al", relationship: "friend", friend_since: 0 },
      { steamid: "dupB", personaname: "Bo", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([owned(9999, 120)]);
    mockGetMeta.mockResolvedValue(
      new Map([[9999, { genres: ["Action", "RPG"], categories: [] }]])
    );

    await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(mockGetMeta).toHaveBeenCalledTimes(1);
    expect(mockGetMeta).toHaveBeenCalledWith([9999]);
  });

  /**
   * With two broad genres on the target, broad overlap alone can be 1; still allow prediction
   * when matchStrength >= 4 (specific tag overlap). Kills mutants: `str >= 5`, `str > 4`, or dropping the branch.
   */
  it("allows prediction when broad overlap is 1 but matchStrength reaches 4 via specific tags", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "str4", personaname: "Edge", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([owned(8801, 240)]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8801, {
      genres: ["RPG", "Simulation"],
      categories: ["Souls-like"],
    });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["Action", "RPG"],
      ["Souls-like"]
    );

    expect(row.genreMatchCount).toBe(1);
    expect(row.predictedMinutes).toBe(240);
  });

  /**
   * Target has two broad labels only — candidate must overlap both (need 2). Kills `need = 1` or `>= 1`.
   */
  it("rejects candidate with only one of two required broad genre overlaps", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "oneb", personaname: "Solo", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([owned(8802, 500)]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8802, { genres: ["Action"], categories: ["Single-player"] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["Action", "RPG"],
      []
    );

    expect(row.genreMatchCount).toBe(0);
    expect(row.predictedMinutes).toBeNull();
  });

  /** Kills mutants: `* 100` omitted, wrong divide order, or `Math.floor` instead of `Math.round`. */
  it("rounds exceedance percent with Math.round on the ratio", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "rnd", personaname: "Round", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(TARGET_APP, 62),
      owned(8803, 60),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8803, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.predictedMinutes).toBe(60);
    expect(row.exceedancePercent).toBe(3);
  });

  /**
   * When exceedance ties, secondary sort is personaName (localeCompare). Kills reversed comparator or dropped tie-break.
   */
  it("orders same exceedance by personaName ascending", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "z1", personaname: "Zoe", relationship: "friend", friend_since: 0 },
      { steamid: "a1", personaname: "Amy", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockImplementation(async () => [
      owned(TARGET_APP, 200),
      owned(8804, 100),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8804, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const rows = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(rows[0].exceedancePercent).toBe(100);
    expect(rows[1].exceedancePercent).toBe(100);
    expect(rows[0].personaName).toBe("Amy");
    expect(rows[1].personaName).toBe("Zoe");
  });

  /** Kills mutants: skipping normalizeGenre / toLowerCase so library tags never match target casing. */
  it("matches genres case-insensitively between target and catalog meta", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "case", personaname: "Case", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([owned(8805, 180)]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8805, { genres: ["ACTION", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(
      VIEWER_STEAM,
      TARGET_APP,
      ["action", "rpg"],
      []
    );

    expect(row.genreMatchCount).toBe(1);
    expect(row.predictedMinutes).toBe(180);
  });

  /**
   * Kills mutants: `predictedMinutes > 0` flipped to `>= 0`, or using `actualMinutes >= 0` for exceedance.
   */
  it("does not set exceedance when prediction is null even if actual playtime is positive", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "nope", personaname: "NoPred", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockResolvedValue([
      owned(TARGET_APP, 999),
      owned(8806, 120),
    ]);
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8806, { genres: ["Strategy"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const [row] = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(row.predictedMinutes).toBeNull();
    expect(row.actualMinutes).toBe(999);
    expect(row.exceedancePercent).toBeNull();
  });

  /**
   * Owned target with no playtime sorts above not-owned; both lack exceedance. Kills sort branch swap.
   */
  it("sorts owns-but-zero-play above does-not-own when neither has exceedance", async () => {
    mockGetFriendList.mockResolvedValue([
      { steamid: "notown", personaname: "NoOwn", relationship: "friend", friend_since: 0 },
      { steamid: "zero", personaname: "Zero", relationship: "friend", friend_since: 0 },
    ]);
    mockGetOwnedGames.mockImplementation(async (sid: string) => {
      if (sid === "notown") {
        return [owned(8807, 120)];
      }
      return [owned(TARGET_APP, 0), owned(8807, 120)];
    });
    const meta = new Map<number, { genres: string[]; categories: string[] }>();
    meta.set(8807, { genres: ["Action", "RPG"], categories: [] });
    mockGetMeta.mockResolvedValue(meta);

    const rows = await getFriendsPredictions(VIEWER_STEAM, TARGET_APP, ["Action", "RPG"], []);

    expect(rows[0].steamId).toBe("zero");
    expect(rows[0].ownsGame).toBe(true);
    expect(rows[1].steamId).toBe("notown");
    expect(rows[1].ownsGame).toBe(false);
  });
});
