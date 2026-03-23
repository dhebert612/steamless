/**
 * Seeds currency rates from Frankfurter API.
 * Run: npx tsx scripts/seed-currency-rates.ts
 * No server needed - uses Prisma directly.
 */
import 'dotenv/config';
import { fetchAndStoreRates } from '../lib/currency-rates';

async function main() {
  const result = await fetchAndStoreRates();
  console.log('Rates updated:', result);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
