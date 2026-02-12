1. Implemented "Sign in through Steam" using Steam OpenID 2.0 (not OAuth 2.0). Users click a Login button, authenticate on Steam, and are redirected back with a session. (Andrew)

2. The architecture consists of three main parts: (1) a Steam auth library (`lib/steam-auth.ts`) that builds redirect URLs, verifies OpenID callbacks, and fetches user profiles from the Steam Web API; (2) a session layer (`lib/session.ts`) using encrypted cookies via `iron-session`; and (3) a Login Button component (`components/LoginButton.tsx`) that shows "Sign in through Steam" when logged out, or the user's avatar, username, and a Log out option when logged in. (Andrew)

3. Four API routes were added: (1) `GET /api/auth/steam` redirects to Steam login; (2) `GET /api/auth/steam/callback` handles the return from Steam, verifies the response, creates or updates the user, and sets the session; (3) `GET /api/auth/me` returns the current user from the session; and (4) `POST /api/auth/logout` clears the session. (Andrew)

4. For the database, the User model was updated with an optional `steamId` and `password` was made optional for Steam-only users. On SQL Server, a standard unique constraint does not allow multiple NULLs, so a filtered unique index was used instead of `@unique` on `steamId`: `CREATE UNIQUE INDEX User_steamId_key ON [User](steamId) WHERE steamId IS NOT NULL`. Because `steamId` is not declared `@unique` in the Prisma schema, use `findFirst` instead of `findUnique` when querying by `steamId`. (Andrew)

5. Required environment variables: (1) `STEAM_API_KEY` from https://steamcommunity.com/dev/apikey; (2) `SESSION_SECRET` (minimum 32 characters) for encrypting session cookies; (3) `DATABASE_URL` with the SQL Server connection string for Prisma migrations; and (4) `SHADOW_DATABASE_URL` for `prisma migrate` on Azure SQL, since the shadow database cannot be auto-created there. (Andrew)

6. For Azure SQL and Prisma 7: the connection URL and shadow database are configured in `prisma.config.ts` instead of the schema; Azure SQL requires a manually created shadow database for migrations; and `prisma db push` works without a shadow database and can be used when `migrate` has connectivity issues. (Andrew)

7. Unit tests were added using Jest and React Testing Library. The setup includes (1) `jest.config.ts` using the Next.js preset with path aliases and `setupFilesAfterEnv`; (2) `jest.setup.ts` importing `@testing-library/jest-dom` for matchers like `toBeInTheDocument`; and (3) `tsconfig.json` updated with `"types": ["jest", "node"]` so TypeScript recognizes Jest globals. Dependencies added: `jest-environment-jsdom`, `@testing-library/jest-dom`, `@testing-library/user-event`, and `@types/jest`. (Andrew)

8. Test files created: (1) `lib/steam-auth.test.ts` for `getSteamLoginUrl`, `extractSteamId`, and `verifySteamCallback` (including mocked fetch for verification and Steam API responses); (2) `app/api/auth/steam/route.test.ts` for missing API key (500) and successful redirect; (3) `app/api/auth/me/route.test.ts` for logged-out vs logged-in responses; (4) `app/api/auth/logout/route.test.ts` for session destroy; and (5) `components/LoginButton.test.tsx` for loading state, Sign in link when logged out, and user info when logged in. Run with `npm run test:unit`. (Andrew)

9. Please modify the .gitlab-ci.yml files and paths for our new directory structure as the server folder was removed since Next doesn't really have a front and backend, look at my current context for reference of directory structure (Byron)

10. can you add type validation const userId = searchParams.get('userId');
const comment = searchParams.get('comment');
const gameId = searchParams.get('gameId'); (David)