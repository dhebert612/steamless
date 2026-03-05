Implemented "Sign in through Steam" using Steam OpenID 2.0 (not OAuth 2.0). Users click a Login button, authenticate on Steam, and are redirected back with a session. (Andrew)

The architecture consists of three main parts: (1) a Steam auth library (`lib/steam-auth.ts`) that builds redirect URLs, verifies OpenID callbacks, and fetches user profiles from the Steam Web API; (2) a session layer (`lib/session.ts`) using encrypted cookies via `iron-session`; and (3) a Login Button component (`components/LoginButton.tsx`) that shows "Sign in through Steam" when logged out, or the user's avatar, username, and a Log out option when logged in. (Andrew)

Four API routes were added: (1) `GET /api/auth/steam` redirects to Steam login; (2) `GET /api/auth/steam/callback` handles the return from Steam, verifies the response, creates or updates the user, and sets the session; (3) `GET /api/auth/me` returns the current user from the session; and (4) `POST /api/auth/logout` clears the session. (Andrew)

For the database, the User model was updated with an optional `steamId` and `password` was made optional for Steam-only users. On SQL Server, a standard unique constraint does not allow multiple NULLs, so a filtered unique index was used instead of `@unique` on `steamId`: `CREATE UNIQUE INDEX User_steamId_key ON [User](steamId) WHERE steamId IS NOT NULL`. Because `steamId` is not declared `@unique` in the Prisma schema, use `findFirst` instead of `findUnique` when querying by `steamId`. (Andrew)

Required environment variables: (1) `STEAM_API_KEY` from https://steamcommunity.com/dev/apikey; (2) `SESSION_SECRET` (minimum 32 characters) for encrypting session cookies; (3) `DATABASE_URL` with the SQL Server connection string for Prisma migrations; and (4) `SHADOW_DATABASE_URL` for `prisma migrate` on Azure SQL, since the shadow database cannot be auto-created there. (Andrew)

For Azure SQL and Prisma 7: the connection URL and shadow database are configured in `prisma.config.ts` instead of the schema; Azure SQL requires a manually created shadow database for migrations; and `prisma db push` works without a shadow database and can be used when `migrate` has connectivity issues. (Andrew)

Unit tests were added using Jest and React Testing Library. The setup includes (1) `jest.config.ts` using the Next.js preset with path aliases and `setupFilesAfterEnv`; (2) `jest.setup.ts` importing `@testing-library/jest-dom` for matchers like `toBeInTheDocument`; and (3) `tsconfig.json` updated with `"types": ["jest", "node"]` so TypeScript recognizes Jest globals. Dependencies added: `jest-environment-jsdom`, `@testing-library/jest-dom`, `@testing-library/user-event`, and `@types/jest`. (Andrew)

Test files created: (1) `lib/steam-auth.test.ts` for `getSteamLoginUrl`, `extractSteamId`, and `verifySteamCallback` (including mocked fetch for verification and Steam API responses); (2) `app/api/auth/steam/route.test.ts` for missing API key (500) and successful redirect; (3) `app/api/auth/me/route.test.ts` for logged-out vs logged-in responses; (4) `app/api/auth/logout/route.test.ts` for session destroy; and (5) `components/LoginButton.test.tsx` for loading state, Sign in link when logged out, and user info when logged in. Run with `npm run test:unit`. (Andrew)

Please modify the .gitlab-ci.yml files and paths for our new directory structure as the server folder was removed since Next doesn't really have a front and backend, look at my current context for reference of directory structure (Byron)

can you add type validation const userId = searchParams.get('userId');
const comment = searchParams.get('comment');
const gameId = searchParams.get('gameId'); (David)

Game description page (`app/games/[id]/page.tsx`): Dynamic route that fetches game data via `getGame(id, currency)` and renders the `GameDescription` component. The currency comes from the `currency` cookie (read in the page) so prices reflect the user's selected region. (Andrew)

`getGame` in `lib/game-data.ts` fetches live player count and price from the Steam Store API. It accepts an optional `currency` param (e.g. `us`, `ca`, `gb`, `de`), normalizes `uk`→`gb` and `eu`→`de` (Steam uses `gb` for UK and `de` for EUR; `cc=eu` returns USD), and passes the region to Steam. Uses `Promise.all` to fetch player count and price in parallel. (Andrew)

Steam API (`lib/steam-api.ts`): `getSteamPrice(appId, cc)` calls the appdetails endpoint with `cc` for region/currency and returns `price` (number) and `priceFormatted` (e.g. `$39.99`, `38,99€`). Uses Steam's `final_formatted` with currency symbol only (no currency code). `getSteamPlayerCount(appId)` fetches current in-game players. Both are cached in memory with configurable TTL via env vars. (Andrew)

`GameDescription` component: Hero area with game image, title, release date, Linux badge; price (formatted from Steam, fallback `$${price.toFixed(2)}`); developer and publisher; metrics cards for review enjoyment %, review count, and active player count; About section; Genres and Features tag groups; Charts placeholder; Reviews & Comments skeleton. (Andrew)

`GameDescription.test.tsx`: Component tests using Jest and React Testing Library (`@jest-environment jsdom`). Covers rendering of game name, release date, price (with `priceFormatted` and fallback); Linux badge visibility; developer and publisher; review enjoyment and count (including 1K/1M formatting); active player count and placeholders; About section; Genres and Features tags; game image vs placeholder; Charts and Reviews sections. (Andrew)

`app/games/[id]/page.test.tsx`: Page tests for the game detail route. Mocks `next/headers` cookies, `@/lib/game-data` getGame, and `next/navigation` notFound (mocked to throw `NEXT_NOT_FOUND`). Covers: successful render when valid id and game exists; currency from cookie passed to getGame; notFound when game is null; notFound when id is not a number (getGame not called). (Andrew)

Game data from Azure DB: `getGame` in `lib/game-data.ts` now fetches base game data from the database via `getGameFromDb` in `lib/crud.ts` (Prisma `game.findUnique` with `reviewGame` included). Still enriches with live Steam price and player count. Maps DB fields: `developers`, `categories`, `genres` parsed from JSON or comma-separated strings; `reviewEnjoyment` computed from `ReviewGame` (positive/total); `releaseDate` formatted; `image` and `libraryHeroImage` from Steam CDN URLs. (Andrew)

Steam CDN images: `getSteamHeaderImageUrl(appId)` returns header.jpg (landscape); `getSteamLibraryHeroUrl(appId)` returns library_hero.jpg (3840×1240). Both use `cdn.cloudflare.steamstatic.com/steam/apps/{id}/...`. GameDetails includes `libraryHeroImage` for full-page background. (Andrew)

Library Hero background: Game page wrapper uses Library Hero as full-page background with `background-attachment: fixed` (follows on scroll), `background-size: cover`, and a shadowed gradient overlay. Hero section within GameDescription also uses Library Hero behind the framed header image with a left-to-right gradient. "Back to Games" link removed. (Andrew)

GameDescription layout: Hero image aspect-ratio 920/430 to match Steam header; reduced padding and gaps; content area styling simplified. About section: description split into paragraphs by `\n\n`; Read More at 75 words (expands to full text, "Show less" to collapse); Play Now! button (green, links to `store.steampowered.com/app/{id}/`, opens in new tab). (Andrew)

GameDescription tests (updated): Added tests for Play Now button (href, target, rel); Read more shown when description >75 words; Read more hidden when short; expand/collapse behavior with userEvent. (Andrew)

Bundles section: Added Bundles section to GameDescription (Steam-style). Shows bundle title, save text, game thumbnails, price, discount badge, and "View on Steam" button. Bundles are fetched via `getBundlesForGame` in `lib/game-data.ts`, which uses appdetails packages first and falls back to scraping the Steam app page for "Complete your collection" bundles not exposed in the API. (Andrew)

Bundle page scraping: `getSteamBundlesFromPage` in `lib/steam-api.ts` fetches the Steam app page and extracts bundle IDs from links (`store.steampowered.com/bundle/{id}/`), app IDs from "Includes X items" sections, prices via regex, and discounts from `-X%` in the HTML. Used when appdetails returns no bundles (e.g. Bloons TD 6, Counter-Strike 1 Anthology). `GameBundle` includes optional `storeUrl` for `/bundle/` URLs instead of `/sub/`. (Andrew)

Bundle prices and currency: Page-scraped bundles extract prices from HTML with expanded regex for $, CDN$, £, €, ¥, R$, ₩, ₹, ฿, Fr, kr. API bundles use `currencyCode` from packagedetails for `Intl.NumberFormat`. Added `formatPriceByCc` and `CC_TO_ISO` in `lib/currency.ts` for fallback formatting when parsed price has no symbol. Bundle prices respect the user's selected currency. (Andrew)

Bundle price robustness: Only show original (strikethrough) price when parsed original is higher than final; otherwise hide to avoid duplicate identical prices. Show discount badge (-X%) whenever found in HTML, even without original price. Added HTML entity decoding (`&#36;`→`$`, etc.) for prices; expanded search block (600→1000 chars) before `addBundleToCart`; fallback to `data-price-final` attribute (cents) when regex fails. (Andrew)

Play Now button: Changed from store URL to `steam://store/{appId}` so clicking opens the Steam client to the game's store page when Steam is installed. Removed `target="_blank"` and `rel` since protocol links are handled by the OS. (Andrew)

Similar games: `getSimilarGames` in `lib/game-data.ts` uses `getSimilarGamesFromDb` with genre OR publisher matching. Added `BROAD_GENRES` filter (Strategy, Action, Adventure, Indie, Casual, RPG, Free to Play) so only non-broad genres (e.g. Tower Defense) are used for matching, avoiding irrelevant results (e.g. Bloons TD 6 → Dota 2). Shows 5 similar games, deduplicated by name. (Andrew)

Your progress (achievements): For logged-in Steam users, GameDescription shows a "Your progress" section with achievement count, progress bar, 5 achievement previews, and "View all" button. Achievements include name, description, icon, and unlock date. `getPlayerProgress` in `lib/game-data.ts` calls `getSteamPlayerAchievements` and merges with `getSteamSchemaForGame` for descriptions and icons. Achievements modal shows full list with expand/collapse. (Andrew)

- Couple thing to notice right now when you edit the user profile and add a new image it gets updated on that given page but when you log out and log back it disappears and goes back to the ? image logo. Also when the image is updated when little ? logo next to your user (email) on the top right should be updated as well why is this happening. Lastly when clicking on friends it should redirect to the actual friend on Steam. I think one of the avatars is getting overwritten in some place in code that's why (it's getting overriden by the default steam logo). (Byron)

- Add test cases to API routes added for user profile, refer to jest.setup.ts if needed for mocking the CRUD and lib/session. (Byron)

Your playtime: Added `ownPlaytimeMinutes` prop to GameDescription; shows "Your playtime" metric card (e.g. 45m, 1h 30m) when logged in via Steam. `getOwnPlaytime` in `lib/game-data.ts` fetches from Steam GetOwnedGames. (Andrew)

- Similar games: Expanded matching to genres, categories, developer, and publisher. `getSimilarGamesFromDb` in `lib/crud.ts` now accepts categories and developers; falls back to all genres when only broad genres exist. Added `SimilarGameCard` with image fallback (placeholder when Steam CDN returns 404). (Andrew)

- GameComments integration: GameDescription was rendering a static skeleton; replaced with `GameComments` component so comments display and users can post. GameComments fetches `/api/auth/me` and `/api/comment/game/[gameId]`, shows sign-in prompt when logged out or comment form when logged in. (Andrew)

- Comment form CSS: Added missing styles in `GameDescription.module.css` for `.commentForm`, `.commentInput`, `.commentSubmitBtn`, `.loginPrompt`, `.commentUsername`, `.commentText` so the form matches the dark theme. (Andrew)

- GameDescription tests: Added tests for Bundles (section, View on Steam link, empty state); Player progress (section visibility); Achievements modal (open, close via button, close via Escape); GameComments integration (sign-in prompt, comment input when logged in); Playtime edge cases (0m, 150h). (Andrew)

- Test fixes: Page tests mock `fetch` for GameComments API calls. `renderAndWait` helper and `waitFor` in GameDescription tests wait for GameComments async fetch to complete, avoiding React act() warnings. API route tests that intentionally trigger error paths (500 responses) use try-catch to suppress expected error logging. (Andrew)

- Generate NEXT.js react structure that matches home page wireframe. The 3 boxes at the bottom hold the pictures of the game with a header above. No need to include the "Take a recommendation quiz" button. The nav bar appears as designed. (Marco)

- Implement `getTopReviewedGame` function using Prisma to get the game with the best ratio of positive reviews to negative reviews. (Marco)

- Add type validation for query parameters: `userId`, `comment`, and `gameId`. (David)

- Add jest tests for the byName route.ts and topReviewed route.ts based on the other api route tests. (Marco)

- Can you help me create the fetch for good and bad reviews (David)

- How would I make it so that for reviews you can only create a review once and you can change it only but you can't create infinite reviews (David)

- Analyze the code base refer to best practices when you code I'm on staging my teammate rebased on merged his own staging I think the bio functionality got nuked find out what happened, I can edit a bio and save but it doesn't actually save when I reload or when I sign out and sign back in. Also for games and friends sub-sections in profile section the games and friends X amount only appears on the right when I actually navigate to games or friends why is that fix it, I want it to appear instantly when you go on profile page is it because it isn't getting automatically fetched? Lastly, for overview for comments and recommended games I want it to show the actual game name and a picture associated to the game not just Game #10 for instance. Confirm changes with me before you do anything. (Byron)

- New Files app/api/game/trending/route.ts, Single endpoint returning all trending data, update lib/crud.ts, add functions for trending queries, rewrite GamesGrid.tsx, new layout with multiple cards per section new GameCard.tsx, reusable card component with game info for updated home page with trending metrics. Has best reviewed, most active, most discussed, new releases, budget picks (Byron)

Navbar enhancements: Active route indicator (highlighted current page); search icon inside search bar; backdrop blur and gradient background; theme toggle (sun/moon) for manual light/dark mode with localStorage persistence. (Andrew)

Global polish: Smooth scroll (`scroll-behavior: smooth`); focus-visible styles for accessibility; Outfit font as primary; page fade-in transition on load; scroll-triggered animations for home sections (fade up on viewport entry). (Andrew)

Game cards: Skeleton loaders for Best Reviewed loading state; image blur-up placeholder; removed placeholder discount badges (-25%, -50%) from Top Value and Trending Discounts since games were not actually on sale. (Andrew)

Micro-interactions: Button scale (0.98) on click for login, logout, currency selector, and theme toggle. (Andrew)

- Light mode: Theme toggle sets `data-theme="light"` or `data-theme="dark"` on `<html>`. All components respect this via `html[data-theme="light"]` and `html:not([data-theme="light"])` selectors. Fixed home page, game description, navbar, profile page, Friends sidebar, and game page to use light backgrounds and dark text when light mode is selected. (Andrew)

- Steamless title: In light mode, replaced gradient text effect (which caused invisible text) with solid dark color for readability. (Andrew)

- Game description layout: Reduced content padding-top (0.75rem) to remove gap between hero image and About section. Hero image uses `object-fit: cover` and `align-self: stretch` (removed fixed aspect-ratio) so it fills the grid cell and no longer shows a cutoff strip when the info panel is taller. (Andrew)

- Background hero image in light mode: Initially removed to fix "whited out" appearance. Restored with subtle overlay (~8–12% opacity) so the library hero shows through without washing out. Page wrapper and heroWithBackground both use the library hero with light gradient in light mode. (Andrew)

- Friends that play this game sidebar: Added light mode styles (white background, dark text, light borders) for `html[data-theme="light"]` and `prefers-color-scheme: light`. (Andrew)

How would I make it so that for reviews you can only create a review once and you can change it only but you can't create infinite reviews(David)

can you help me create the fetch for good and bad reviews(David)

- Generate a few tests like the other ones for the new route. (Marco)

- README update: Added project description, development commands, Local DB setup (SQL Server, Prisma, DATABASE_URL, SHADOW_DATABASE_URL), Local Blob setup (Azurite, seed:blob), required env vars (STEAM_API_KEY, SESSION_SECRET), Cloud DB and Cloud Blob configuration for production. (Andrew)

- Rebase conflict resolution: Resolved merge conflict in `GameDescription.tsx` when rebasing Bug_fixing onto staging. Merged both branches: from Bug_fixing—userId, isLoading state, and useEffect fetching `/api/auth/me` for GameReview; from 28adb4c—viewAllBtnRef, modalRef, hasOpenedModal refs and modal focus/keyboard-trap useEffect (Escape to close, Tab trapping). Both useEffects retained. (Andrew)

- Friends online status: Added online indicator and "last seen" display to the Friends tab on the profile page. Extended `SteamFriend` interface in `lib/steam-api.ts` with `personastate` (Steam's online status where 0=Offline, 1-6=various online states like Online, Busy, Away, Snooze, Looking to trade, Looking to play) and `lastlogoff` (Unix timestamp of last logout). Updated `getSteamFriendList` to extract these fields from Steam's GetPlayerSummaries API response. Added `formatLastSeen` helper in `ProfilePageClient.tsx` that shows relative time for recent activity ("Just now", "5m ago", "2h ago", "3d ago") and falls back to actual date for older timestamps ("Jan 15"). Friend cards now display a green circle indicator positioned on the avatar corner when online (`personastate >= 1`), "Online" text in green, or "Last seen X ago" for offline friends. Falls back to "Friends since" date if no lastlogoff data is available. CSS additions include `.friendAvatarContainer` for positioning, `.onlineIndicator` (green circle with border cutout effect and subtle glow), `.friendOnline` (green text), and `.friendLastSeen` (muted text). Added test cases in `friends/route.test.ts` for online status, offline status with lastlogoff, all persona states (0-6), and private profiles without status data. (Byron)

- Friends status indicator fix: Changed status indicator to always be visible (green for online, grey for offline) instead of only showing when online. "Friends since" date now always displays below the status text. Refactored CSS from single `.onlineIndicator` class to base `.statusIndicator` with `.statusOnline` (green with glow) and `.statusOffline` (grey) modifier classes. Updated `ProfilePageClient.tsx` to always render the indicator with dynamic class based on `isOnline` state, always render "Friends since" date, and show "Online" or "Last seen" as additional info when available. Note: "Last seen" only appears when Steam provides `lastlogoff` data, which depends on the friend's privacy settings. (Byron)

- Average playtime: Added SteamSpy integration for average playtime per game. `lib/steamspy.ts` fetches from SteamSpy API (`average_forever`, `median_forever`). SteamSpy returns playtime in **seconds** (their site displays "562:52" as minutes:seconds), so we convert to minutes by dividing by 60 in `getSteamSpyPlaytime`. `GameDetails` includes `averagePlaytimeMinutes`; `getGame` fetches SteamSpy data in parallel. GameDescription shows "Avg. playtime" metric card using `formatPlaytime` (e.g. 9h 23m for CS2). Cached 1h via `STEAMSPY_CACHE_SECONDS`. (Andrew)

- Jest next/image mock: Mocked `next/image` in `jest.setup.ts` so unit tests don't depend on `next.config` `images.remotePatterns`; the mock renders a plain `<img>` with src/alt. Fixes CI failures when tests use external image URLs (e.g. example.com, pravatar.cc). (Andrew)

- Image domains: Added `i.pravatar.cc` to `next.config.ts` `remotePatterns` for comment user avatars in GameComments. (Andrew)

- can you add that the test, lint, and build jobs only run if the files in app/, lib/, the config files or this .gitlab-ci.yml file. Also seperated build and lint into two different jobs. Make lint part of the test stage. (Marco)

- Friend comparison feature: Added ability to compare your game stats/achievements with friends who play the same game. Created two new API endpoints: (1) `GET /api/profile/steam/friends-with-game` that takes steamId and appId, checks which friends own the game using `getSteamOwnedGame`, and returns up to 50 friends sorted by playtime; (2) `GET /api/profile/steam/friend-game-stats` that fetches a friend's achievements and stats for a game with global percentages merged in. Updated `ProfilePageClient.tsx` to add a "Friends Who Play" section at the bottom of the game stats slide-out panel showing friend avatars with playtime. Clicking a friend opens a centered comparison modal with side-by-side view showing both users' avatars/names, achievement summary counts, a comparison table with checkmarks for achieved/not-achieved per user with global percentages, and a stats comparison table highlighting the winner in green. Added comprehensive CSS for the friends list in the panel (`.friendsWithGameList`, `.friendWithGameCard`) and the comparison modal (`.comparisonModal`, `.comparisonUserCards`, `.comparisonTable` with header/rows). Modal supports Escape key to close and shows "No mutual friends play this game" when none found. Added unit tests for both new API endpoints covering parameter validation, empty states, sorting, error handling, and rate limiting (50 friend cap). (Byron)

- Removed game-specific stats from profile page: Steam's game stats API returns cryptic internal names (e.g. `stats_60`, `stats_61`) instead of human-readable names, making the stats comparison useless. Removed the "Stats Comparison" section from the friend comparison modal in `ProfilePageClient.tsx`. Removed `GameStatsStat` and `FriendStat` interfaces, `stats`/`hasStats` fields from `GameStatsResponse` and `FriendGameStatsResponse`, and all stats-fetching logic (`getSteamUserStatsForGame`, `getSteamGlobalStatsForGame`) from both `game-stats/route.ts` and `friend-game-stats/route.ts`. Removed `.comparisonTableStatName` and `.comparisonStatsTable` CSS rules. Updated test files to remove stats-specific test cases. Achievements remain fully intact in both the slide-out panel and friend comparison modal. (Byron)

- Fix achievement text overflow: Long achievement names and descriptions were overflowing their containers on the profile page achievements tab. Added `overflow: hidden`, `text-overflow: ellipsis`, and `white-space: nowrap` to `.achievementName` and `.achievementDesc` in `ProfilePage.module.css`. (Byron)

- Add a component that can attach to comments, games and somewhere in the profile where users can add reaction like discord. Make it so they can choose for a list of 5, they can add one at a time and can remove their reaction. (Marco)

- Fix Steam sign-in "Invalid return protocol" error on staging deployment: Investigated why clicking "Sign in through Steam" on the Azure-deployed staging site returned an error page from Steam. Root cause was the `APP_URL` GitLab CI/CD variable was set to the staging domain without the `https://` protocol prefix. Since `getBaseUrl()` in `lib/url-utils.ts` checks `APP_URL` first and returns it directly, the `openid.return_to` URL sent to Steam had no protocol, causing Steam to reject it with "Invalid return protocol". Fix was adding `https://` to the `APP_URL` CI/CD variable value. Added a diagnostic `/api/hello` endpoint temporarily to confirm Azure headers and `APP_URL` value, then reverted it. Also documented `APP_URL` as a required env var in README.md and fixed broken markdown links in the Production section. (Byron)

- Compare page analytics charts: Added five analytical charts to `/compare`. (1) **Median vs average playtime by genre** – extended `lib/steamspy-genre.ts` with `getSteamSpyPlaytimeFullByGenre` and `getSteamSpyPlaytimeFullByGenres` returning both average and median; `PlaytimeByGenreChart` now shows grouped bars with legend. (2) **Genre distribution in catalog** – `getGenreDistribution` in `lib/crud.ts` parses `Game.genres` and returns counts; `GenreDistributionChart` (pie chart) displays catalog breakdown. (3) **Best value games (hours per dollar)** – `lib/steamspy-top.ts` fetches SteamSpy `top100owned`, computes `hoursPerDollar` from playtime ÷ price; `ValueScoreChart` shows top 15. (4) **Your playtime vs SteamSpy average** – `/api/compare/personal-vs-steamspy` (auth required) fetches user's top 10 games by playtime and SteamSpy averages; `PersonalVsSteamSpyChart` shows grouped bars. (5) **Friends' playtime (your top game)** – `/api/compare/friends-playtime` (auth required) uses `getFriendsPlayingGame` for user's most-played game; `FriendsPlaytimeChart` shows you vs friends. Compare page fetches public data in parallel; auth-dependent charts show "Sign in with Steam" when logged out. (Andrew)

- Price vs playtime chart tooltip: Rounded decimals in the tooltip for `PricePlaytimeChart` – price shows 2 decimal places (e.g. $79.99), playtime shows 1 decimal place (e.g. 46.9 hours instead of 46.88333). Added `priceLabel` and `playtimeLabel` formatted fields to chart data; chart positions unchanged. (Andrew)

- Compare page background prefetching: Prefetch chart data so charts appear immediately when navigating to Compare. Created `lib/compare-prefetch.ts` with cache and `prefetchComparePublic()` for playtime-by-genre, genre-distribution, and value-score APIs. Added `CompareDataPrefetcher` component (runs in layout via `requestIdleCallback` after app load). Added prefetch on Compare link hover in Navbar. Compare page now: initializes state from cache when available, skips loading when prefetched; uses `clearComparePublicCache()` in tests for isolation. (Andrew)

- Profile catalog worth: Added a "Catalog Worth" stat to the profile page showing the total value of all games in the user's Steam library. Created `GET /api/profile/catalog-value?steamId=` that fetches owned games via Steam API and sums prices from the DB catalog (games in our Game table). Returns `{ totalValue, gameCount, pricedGameCount }`; cached 5 min with stale-while-revalidate. Profile stats bar displays the value (e.g. $1,234 or "Free" when all free) with tooltip "Total value of games in your library (based on catalog prices)". Shown only when user has games and steamId; works for any profile view (steamId passed as query param). Added unit tests for the catalog-value route. (Andrew)
- Add a component that can attach to comments, games and somewhere in the profile where users can add reaction like discord. Make it so they can choose for a list of 5, they can add one at a time and can remove their reaction. (Marco)

- Can you help me get all the items for the feed (Comment, recommendation, reactions)
(David)

- Can you write tests for this route.
(David)
- Fix achievement comparison modal showing all-X rows despite having unlocked achievements: Root cause was the sort in `ProfilePageClient.tsx` ordering achievements by global rarity ascending then slicing to 20, so the displayed rows were always the game's hardest achievements (which almost no one has unlocked). Fixed by pre-pairing each user achievement with its matching friend achievement (by `apiname`), then sorting so any achievement unlocked by either player rises to the top, with rarity as the tiebreak within each group. Also added a "Show all N achievements" / "Show less" toggle button (rendered only when total > 20) with `showAllComparison` state that resets to collapsed each time a new friend comparison is opened. Added `ProfilePageClient.test.tsx` with 8 tests covering: Show all button visibility (> 20 vs ≤ 20 achievements), expand/collapse toggle, exact row counts before and after expanding, sort order (unlocked before locked), and state reset on re-open. (Byron)

- Profile page and home page code quality: Fixed anti-patterns and optimized both pages. (1) **div[role=button] → button** – games tab game cards were `<div role="button" tabIndex={0} onKeyDown={...}>`, replaced with native `<button>` elements (keyboard handling is free, more accessible, less code); updated `.gameCard` CSS to support button elements (`width: 100%`, `text-align: left`, `padding: 0`). (2) **Memoized sorted games** – `[...games].sort(...)` was computed inline on every render (twice in JSX); added `useMemo` so the sort runs only when `games` changes. (3) **Search debounce** – home page search `useEffect` fired on every keystroke; added 300ms debounce inside the effect while keeping `AbortController` to cancel in-flight requests. (4) **Click-outside to close search** – search results dropdown had no dismissal mechanism; added `useRef` + `mousedown` event listener that clears results when clicking outside the wrapper. (5) **Missing `setLoading(true)`** – achievements tab fallback-games-fetch branch ran without setting the loading state. (6) **Error states for user actions** – avatar upload and bio save previously had `catch(() => {})` with no user feedback; added `uploadError` and `bioError` state that render inline error messages on failure; cancel button also clears the bio error. Added 3 tests to `ProfilePageClient.test.tsx` covering: bio save failure shows error, cancel clears the error, avatar upload failure (no URL returned) shows error. (Byron)
