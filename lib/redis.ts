import { createClient } from "redis";

const url = process.env.REDIS_URL;
if (!url) throw new Error("Missing REDIS_URL");

declare global {
  var _redisClient: ReturnType<typeof createClient> | undefined;
}

export const redis =
  global._redisClient ??
  createClient({
    url,
    // Helps detect broken connections faster:
    socket: { reconnectStrategy: (retries) => Math.min(retries * 50, 1000) },
  });

if (process.env.NODE_ENV !== "production") global._redisClient = redis;

redis.on("error", (err) => console.error("Redis error:", err));

export async function getRedis() {
  if (!redis.isOpen) await redis.connect();
  return redis;
}