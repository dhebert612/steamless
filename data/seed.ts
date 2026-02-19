import 'dotenv/config';
import * as sql from 'mssql';
import { readFileSync } from 'fs';
import path from 'path';

const gamesData = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'games.json'), 'utf8'));

function parseReleaseDate(s: unknown): Date | null {
  if (!s) return null;
  const d = new Date(String(s));
  return isNaN(d.getTime()) ? null : d;
}

function parsePrice(v: unknown): string {
  if (v === null || v === undefined) return '0';
  if (typeof v === 'number') return v.toFixed(2);
  const n = Number(String(v).replace(/[^0-9.-]/g, ''));
  return isNaN(n) ? '0' : n.toFixed(2);
}

async function main() {
  const config: sql.config = {
    server: process.env.SERVER ?? '',
    database: process.env.DATABASE ?? '',
    user: process.env.USER ?? '',
    password: process.env.PASSWORD ?? '',
    options: {
      encrypt: process.env.ENCRYPT !== 'false',
      trustServerCertificate: process.env.TRUST_SERVER_CERTIFICATE === 'true',
    },
    port: process.env.PORT ? Number(process.env.PORT) : 1433,
  };

  if (!config.server || !config.database || !config.user) {
    throw new Error('Missing DB env vars: SERVER, DATABASE, USER, PASSWORD');
  }

  const pool = await sql.connect(config);

  try {
    // Seed users
    const users = [
      { username: 'alice', steamId: 'alice_steam' },
      { username: 'bob', steamId: 'bob_steam' },
    ];

    for (const u of users) {
      await pool.request()
        .input('username', sql.NVarChar(200), u.username)
        .input('steamId', sql.NVarChar(200), u.steamId)
        .query(`
IF EXISTS (SELECT 1 FROM [User] WHERE username = @username)
  UPDATE [User] SET steamId = @steamId WHERE username = @username;
ELSE
  INSERT INTO [User] (username, steamId) VALUES (@username, @steamId);
`);
    }

    // Seed games
    const games = Object.values(gamesData) as {
      id?: number | string;
      name?: string;
      releaseDate?: unknown;
      price?: unknown;
      desc?: string;
      description?: string;
      developers?: string;
      publisher?: string;
      publishers?: string;
      categories?: string;
      genres?: string;
      linux?: unknown;
    }[];

    for (const g of games) {
      if (!g || g.id == null) continue;
      const id = Number(g.id);
      if (!Number.isFinite(id)) continue;

      const releaseDate = parseReleaseDate(g.releaseDate);
      const price = parsePrice(g.price);

      await pool.request()
        .input('id', sql.Int, id)
        .input('name', sql.NVarChar(sql.MAX), g.name ?? 'Unknown')
        .input('releaseDate', sql.DateTime2, releaseDate)
        .input('price', sql.Decimal(18, 2), price)
        .input('description', sql.NVarChar(sql.MAX), g.desc ?? g.description ?? '')
        .input('developers', sql.NVarChar(sql.MAX), g.developers ?? '')
        .input('publisher', sql.NVarChar(sql.MAX), g.publisher ?? g.publishers ?? '')
        .input('categories', sql.NVarChar(sql.MAX), g.categories ?? '')
        .input('genres', sql.NVarChar(sql.MAX), g.genres ?? '')
        .input('linux', sql.Bit, !!g.linux)
        .query(`
IF EXISTS (SELECT 1 FROM [Game] WHERE id = @id)
  UPDATE [Game]
  SET name = @name,
      releaseDate = @releaseDate,
      price = @price,
      description = @description,
      developers = @developers,
      publisher = @publisher,
      categories = @categories,
      genres = @genres,
      linux = @linux
  WHERE id = @id;
ELSE
  INSERT INTO [Game] (id, name, releaseDate, price, description, developers, publisher, categories, genres, linux)
  VALUES (@id, @name, @releaseDate, @price, @description, @developers, @publisher, @categories, @genres, @linux);
`);
    }

    console.log('Seeding complete');
  } finally {
    await pool.close();
  }
}

main().catch((e) => {
  console.error('Seeding failed:', e);
  process.exitCode = 1;
});