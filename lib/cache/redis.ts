import { createClient } from "redis";

let client: ReturnType<typeof createClient> | undefined;
let connecting: Promise<void> | undefined;

const MAX_FALLBACK_KEYS = 5000;
const memoryStore = new Map<string, { count: number; expiresAt: number }>();

function memoryRateLimit(key: string, limit: number, windowSeconds: number) {
  const now = Date.now();
  const existing = memoryStore.get(key);
  if (!existing || existing.expiresAt <= now) {
    if (memoryStore.size >= MAX_FALLBACK_KEYS) {
      for (const [k, entry] of memoryStore) {
        if (entry.expiresAt <= now) memoryStore.delete(k);
        if (memoryStore.size < MAX_FALLBACK_KEYS) break;
      }
      if (memoryStore.size >= MAX_FALLBACK_KEYS) {
        // Never evict an active counter to make room for an unknown identity.
        return { allowed: false, retryAfter: 1 };
      }
    }
    memoryStore.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return { allowed: 1 <= limit, retryAfter: 1 > limit ? windowSeconds : 0 };
  }
  existing.count += 1;
  const retryAfter = Math.max(1, Math.ceil((existing.expiresAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    retryAfter: existing.count > limit ? retryAfter : 0,
  };
}

export function resetMemoryRateLimitForTests() {
  memoryStore.clear();
}

async function redisClient() {
  if (!process.env.REDIS_URL) return null;
  if (!client) {
    client = createClient({
      url: process.env.REDIS_URL,
      socket: { connectTimeout: 1000, reconnectStrategy: false },
      commandOptions: { timeout: 1000 },
      disableOfflineQueue: true,
    });
    client.on("error", () => {});
  }
  if (!client.isOpen && !connecting) {
    connecting = client
      .connect()
      .then(() => undefined)
      .finally(() => {
        connecting = undefined;
      });
  }
  await connecting;
  return client.isReady ? client : null;
}

export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  try {
    const redis = await redisClient();
    if (!redis) return memoryRateLimit(key, limit, windowSeconds);
    const id = "rate-limit:" + key;
    // EXPIRE NX sets or repairs a missing TTL without extending the active window.
    const [count, , ttl] = await redis
      .multi()
      .incr(id)
      .expire(id, windowSeconds, "NX")
      .ttl(id)
      .exec();
    if (typeof count !== "number" || typeof ttl !== "number" || ttl < 0)
      throw new Error("RATE_LIMIT_UNAVAILABLE");
    const fallback = memoryStore.get(key);
    const combined = count + (fallback && fallback.expiresAt > Date.now() ? fallback.count : 0);
    return { allowed: combined <= limit, retryAfter: combined > limit ? Math.max(1, ttl) : 0 };
  } catch {
    return memoryRateLimit(key, limit, windowSeconds);
  }
}

export async function cacheGet<T>(key: string) {
  try {
    const redis = await redisClient();
    const value = redis ? await redis.get(key) : null;
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, seconds: number) {
  try {
    const redis = await redisClient();
    if (redis) await redis.set(key, JSON.stringify(value), { EX: seconds });
  } catch {
    // La caché es degradable; no bloquea la respuesta principal.
  }
}

export async function cacheDel(...keys: string[]) {
  if (!keys.length) return;
  try {
    const redis = await redisClient();
    if (redis) await redis.del(keys);
  } catch {
    // La invalidación degradable no bloquea la escritura principal.
  }
}
