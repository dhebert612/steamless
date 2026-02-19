# Steamless

A game discovery and analytics platform that helps PC gamers find games through personalized recommendations and trend insights. Steamless aggregates data from Steam's API and presents it through interfaces designed to avoid Steam's overwhelming catalog.

## Development

```bash
npm install
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

### Local DB

Uses SQL Server with Prisma. Set these environment variables:

- `DATABASE_URL` – SQL Server connection string for Prisma
- `SHADOW_DATABASE_URL` – Required for `prisma migrate` on Azure SQL (shadow DB cannot be auto-created)

For local development, use a local SQL Server instance or Azure SQL. Run migrations:

```bash
npx prisma migrate dev
```

If `migrate` has connectivity issues, `prisma db push` works without a shadow database.

### Local Blob (Azurite)

For local blob storage, run Azurite:

```bash
npm run azurite
```

Optional env vars: `AZURITE_HOST` (default `127.0.0.1`), `AZURITE_BLOB_PORT` (default `10000`), `AZURE_BLOB_CONTAINER` (default `steamlessblob`). Seed blob data:

```bash
npm run seed:blob
```

### Required environment variables

- `STEAM_API_KEY` – From [Steam Web API Key](https://steamcommunity.com/dev/apikey)
- `SESSION_SECRET` – Minimum 32 characters for encrypting session cookies

## Testing

Jest is already configured. No extra setup required.

```bash
npm install
npm run test:unit
```

Other commands:
- `npm run test:unit:watch` – re-run tests when files change
- `npm run test:unit:coverage` – run tests with coverage report
- `npm run test` – run unit and e2e tests

## Production

Production URL: https://steamlessdeployment-a7cwdjhveccxdffu.canadacentral-01.azurewebsites.net  

### Cloud DB

Set `DATABASE_URL` and `SHADOW_DATABASE_URL` to your Azure SQL connection strings. Configured in `prisma.config.ts`.

### Cloud Blob

Set `PRODUCTION=true` (or `1`) and:

- `AZURE_STORAGE_ACCOUNT` – Azure Storage account name
- `AZURE_SAS` – SAS token for blob access
- `AZURE_BLOB_CONTAINER` – Container name (default `helloblob` in production)
