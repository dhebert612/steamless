import { getRedis } from "./redis";

const DEFAULT_NAMESPACE = "steamless";

export function makeCacheKey(namespace: string, key: string) {
  return `${namespace}:${key}`;
}

export async function getCachedJson<T>(key: string, namespace = DEFAULT_NAMESPACE): Promise<T | null> {
  const redis = await getRedis();
  const fullKey = makeCacheKey(namespace, key);
  try {
    const raw = await redis.get(fullKey);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (e) {
    console.error("getCachedJson error for", fullKey, e);
    return null;
  }
}

export async function setCachedJson<T>(key: string, value: unknown, ttlSeconds: number, namespace = DEFAULT_NAMESPACE): Promise<void> {
  const redis = await getRedis();
  const fullKey = makeCacheKey(namespace, key);
  try {
    const raw = JSON.stringify(value);
    // Use SET with EX to set TTL in seconds
    await redis.set(fullKey, raw, { EX: ttlSeconds });
  } catch (e) {
    console.error("setCachedJson error for", fullKey, e);
  }
}

export async function delCache(key: string, namespace = DEFAULT_NAMESPACE): Promise<void> {
  const redis = await getRedis();
  const fullKey = makeCacheKey(namespace, key);
  try {
    await redis.del(fullKey);
  } catch (e) {
    console.error("delCache error for", fullKey, e);
  }
}
