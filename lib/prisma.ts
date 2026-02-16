import 'dotenv/config'
import { PrismaMssql } from '@prisma/adapter-mssql'
import { PrismaClient } from "@prisma/client";

function mustEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env var: ${name}`);
  return v;
}

let _prisma: PrismaClient | null = null;

function getPrisma(): PrismaClient {
  if (_prisma) return _prisma;
  const config = {
    server: mustEnv("SERVER"),
    port: 1433,
    database: mustEnv("DATABASE"),
    user: mustEnv("USER"),
    password: mustEnv("PASSWORD"),
    options: {
      encrypt: process.env.ENCRYPT !== 'false',
      trustServerCertificate: process.env.TRUST_SERVER_CERTIFICATE === 'true',
    },
  };
  const adapter = new PrismaMssql(config);
  _prisma = new PrismaClient({ adapter });
  return _prisma;
}

/** Lazy-initialized so build (no env) doesn't throw; only fails when a route actually uses the DB. */
export const prisma = new Proxy({} as PrismaClient, {
  get(_, prop) {
    return (getPrisma() as unknown as Record<string | symbol, unknown>)[prop];
  }
});
