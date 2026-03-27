# Steamless

**Team 1:**
- Andrew Marks
- Byron Yulun Yang
- David Alexandre Hébert Aguilar
- Marc-Olivier Carrier-Favreau

---

## Description

A game discovery and analytics platform that helps PC gamers find games through personalized recommendations and trend insights. Steamless aggregates data from Steam's API and presents it through interfaces designed to avoid Steam's overwhelming catalog.

### Screenshots

![Screenshot1](readmeImages/image.png)
![Screenshot2](readmeImages/image-1.png)
![Screenshot3](readmeImages/image-2.png)

### Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend/Backend | Next.js |
| Language | TypeScript |
| Database | Azure SQL / Local MSSQL |
| Blob Storage | Azure Blob / Azurite |

---

## Local Development Setup

Follow these steps to run Steamless locally.

### Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Docker](https://www.docker.com/) (for local database)
- [Git](https://git-scm.com/)
- A [Steam Web API Key](https://steamcommunity.com/dev/apikey)

### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd steamless
```

### Step 2: Install Dependencies

```bash
npm install
```

### Step 3: Configure Environment Variables

Create a `.env` file in the project root with the following variables:

```env
# Database Configuration
SERVER=localhost
DATABASE=Steamless
USER=sa
PASSWORD=YourStrongPassword123!
PORT=1433
ENCRYPT=true
TRUST_SERVER_CERTIFICATE=true
DATABASE_URL="sqlserver://localhost:1433;database=Steamless;user=sa;password=YourStrongPassword123!;encrypt=true;trustServerCertificate=true;"

# Steam API
STEAM_API_KEY=your_steam_api_key_here

# Session (minimum 32 characters)
SESSION_SECRET=your_session_secret_at_least_32_characters_long
```

> **Note:** Replace `YourStrongPassword123!` with your chosen password (must match in all places).

### Step 4: Start the Local Database

1. Make sure Docker is running
2. Start the MSSQL container:

```bash
. startLocalDB.sh
```

> **Windows Users:** You may need to run `bash startLocalDB.sh` or use Git Bash.

### Step 5: Seed the Database

**First time setup:**

```bash
. seed.sh
```

**Subsequent resets (clears and re-seeds):**

```bash
. reSeed.sh
```

### Step 6: Generate Prisma Client

```bash
npx prisma generate
```

### Step 7: Start Local Blob Storage (Optional)

If you need blob storage for avatars/images:

```bash
npm run azurite
```

Then seed blob data:

```bash
npm run seed:blob
```

**Optional Azurite environment variables:**

| Variable | Default | Description |
|----------|---------|-------------|
| `AZURITE_HOST` | `127.0.0.1` | Azurite host |
| `AZURITE_BLOB_PORT` | `10000` | Blob service port |
| `AZURE_BLOB_CONTAINER` | `steamlessblob` | Container name |

### Step 8: Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Create production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run azurite` | Start local blob storage |
| `npm run seed:blob` | Seed blob storage data |

---

## Testing

Jest is pre-configured. No additional setup required.

```bash
# Run unit tests
npm run test:unit

# Run tests in watch mode
npm run test:unit:watch

# Run tests with coverage report
npm run test:unit:coverage

# Run all tests (unit + e2e)
npm run test
```

---

## Production Deployment

### Live URLs

- **Staging:** [Steamless Staging](https://steamless-staging-hge0bhdmbee9bpeu.canadacentral-01.azurewebsites.net)
- **Production:** [Steamless Production](https://steamlessdeployment-a7cwdjhveccxdffu.canadacentral-01.azurewebsites.net)

### Cloud Database

Set these environment variables for Azure SQL:

- `DATABASE_URL` – Azure SQL connection string
- `SHADOW_DATABASE_URL` – Shadow database connection string (for Prisma migrations)

Configuration is in `prisma.config.ts`.

### Cloud Blob Storage

Set these environment variables:

| Variable | Description |
|----------|-------------|
| `PRODUCTION` | Set to `true` or `1` |
| `AZURE_STORAGE_ACCOUNT` | Azure Storage account name |
| `AZURE_SAS` | SAS token for blob access |
| `AZURE_BLOB_CONTAINER` | Container name (default: `helloblob`) |

---

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Database connection string |
| `STEAM_API_KEY` | Yes | Steam Web API key |
| `SESSION_SECRET` | Yes | Session encryption key (32+ chars) |
| `APP_URL` | Production | Public URL for Steam OAuth callbacks |
| `PRODUCTION` | Production | Enable production mode for blob storage |
| `AZURE_STORAGE_ACCOUNT` | Production | Azure Storage account name |
| `AZURE_SAS` | Production | Azure blob SAS token |
| `AZURE_BLOB_CONTAINER` | Optional | Blob container name |
| `CRON_SECRET` | Optional | Secret for `/api/cron/currency-rates` (recommended in production) |

---

## Currency Conversion Rates

Price filters use daily exchange rates from [Frankfurter](https://www.frankfurter.app/). Rates are stored in the `CurrencyRate` table.

### Setup

1. **Create the table** (if not already applied):

   ```bash
   npx prisma db push
   ```

   If `db push` fails due to schema drift:

   ```bash
   npm run db:create-currency-table
   ```

2. **Seed initial rates** (no server needed):

   ```bash
   npx tsx scripts/seed-currency-rates.ts
   ```

   Or call `GET /api/cron/currency-rates` (with dev server running). If `CRON_SECRET` is set, include `Authorization: Bearer <CRON_SECRET>`.

### Daily Updates

Call the cron endpoint once per day (e.g. after 17:00 CET when Frankfurter updates):

- **Azure:** Use a Timer-triggered Function or WebJob to call the endpoint
- **External:** Use a cron service (e.g. cron-job.org) to call `https://your-domain/api/cron/currency-rates` with the auth header

---

## Credits & References

- [Steam Web API](https://steamcommunity.com/dev)
- [Steam Games Dataset (Kaggle)](https://www.kaggle.com/datasets/fronkongames/steam-games-dataset)

**AI Assistants Used:**
- Claude
- Cursor
- Copilot

## Empty commit 
adsadasd