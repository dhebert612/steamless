/**
 * Creates the CurrencyRate table via raw SQL.
 * Run when prisma db push fails: npx tsx scripts/create-currency-rate-table.ts
 */
import 'dotenv/config';
import { prisma } from '../lib/prisma';

const SQL = `
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'CurrencyRate')
BEGIN
  CREATE TABLE [CurrencyRate] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [code] NVARCHAR(10) NOT NULL,
    [rateToUsd] FLOAT NOT NULL,
    [updatedAt] DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT [CurrencyRate_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [CurrencyRate_code_key] UNIQUE ([code])
  );
END
`;

async function main() {
  try {
    await (prisma as unknown as { $executeRawUnsafe: (sql: string) => Promise<unknown> }).$executeRawUnsafe(SQL);
    console.log('CurrencyRate table created (or already exists).');
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg.includes('CurrencyRate') && (msg.includes('already exists') || msg.includes('duplicate'))) {
      console.log('CurrencyRate table already exists.');
      return;
    }
    throw e;
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => process.exit(0));