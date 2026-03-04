# Steamless

TEAM 1:
- Andrew Marks
- Byron Yulun Yang
- David Alexandre Hébert Aguilar
- Marc-Olivier Carrier-Favreau

## Description

A game discovery and analytics platform that helps PC gamers find games through personalized recommendations and trend insights. Steamless aggregates data from Steam's API and presents it through interfaces designed to avoid Steam's overwhelming catalog.

### Screen shots

![Screenshot1](readmeImages/image.png)
![Screenshot2](readmeImages/image-1.png)
![Screenshot3](readmeImages/image-2.png)

### Stack

Frontend/Backend: NEXT.JS<br>
Language: TypeScript<br>
Database: Azure SQL<br>

## Development

```bash
npm install
npm run dev      # Start dev server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

### Local DB

Uses mssql image in docker compose container.

Make sure to include the following in your .env file:
```
SERVER = localhost
DATABASE = Steamless
USER = sa
PASSWORD = <password>
PORT = 1433
ENCRYPT = true
TRUST_SERVER_CERTIFICATE = true
DATABASE_URL="sqlserver://localhost:1433;database=Steamless;user=sa;password=<password>;encrypt=true;trustServerCertificate=true;"
```

To start the container, do the following from the root:
```
. startLocalDB.sh
```

If it's the first time you are seeding the DB do:
```
. seed.sh
```

For every subsequent time, the volume needs to be replaced so use:
```
. reSeed.sh
```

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
- `APP_URL` – Public-facing URL of the deployed app (e.g. `https://your-app.azurewebsites.net`). Required on Azure so Steam OpenID callbacks use HTTPS. For local dev, this can be omitted.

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

Staging URL: [Steamless staging](https://steamless-staging-hge0bhdmbee9bpeu.canadacentral-01.azurewebsites.net)

Production URL: [Steamless prod](https://steamlessdeployment-a7cwdjhveccxdffu.canadacentral-01.azurewebsites.net)

### Cloud DB

Set `DATABASE_URL` and `SHADOW_DATABASE_URL` to your Azure SQL connection strings. Configured in `prisma.config.ts`.

### Cloud Blob

Set `PRODUCTION=true` (or `1`) and:

- `AZURE_STORAGE_ACCOUNT` – Azure Storage account name
- `AZURE_SAS` – SAS token for blob access
- `AZURE_BLOB_CONTAINER` – Container name (default `helloblob` in production)

## Credits/References

- Steam API
- Steam game data set: https://www.kaggle.com/datasets/fronkongames/steam-games-dataset

AI assistants:
- Claud
- Cursor
- Copilot