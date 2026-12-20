import { Logger } from "./logger";
import { env, isBun } from "./runtime";

type Store = {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttl: number): Promise<unknown>;
};

interface MemoryEntry {
  value: string;
  expiresAt: number;
  staleUntil: number;
}

const MEMORY_CACHE_LIMIT = 500;
const STALE_CACHE_MS = 15 * 60 * 1000;
const MEMORY_CACHE_MS = 60 * 1000;
const memoryCache = new Map<string, MemoryEntry>();
const inFlight = new Map<string, Promise<{ data: unknown; cached: boolean }>>();

function setMemory(key: string, value: string, ttlSeconds: number) {
  const expiresAt = Date.now() + ttlSeconds * 1000;
  memoryCache.set(key, {
    value,
    expiresAt,
    staleUntil: expiresAt + STALE_CACHE_MS,
  });
  if (memoryCache.size > MEMORY_CACHE_LIMIT) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined && oldestKey !== key) memoryCache.delete(oldestKey);
  }
}

function parseJson<T>(value: string): T | null {
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

async function createStore(): Promise<Store | null> {
  const url = env.REDIS_URL;
  if (!url) {
    Logger.info("[Cache] Disabled (REDIS_URL is not set)");
    return null;
  }
  if (!isBun) {
    Logger.warn("[Cache] Redis caching needs the Bun runtime; running without cache");
    return null;
  }
  const bunSpecifier = "bun";
  const { RedisClient } = await import(bunSpecifier);
  const client = new RedisClient(url, {
    autoReconnect: true,
    connectionTimeout: 5_000,
    maxRetries: 3,
  });
  try {
    await client.connect();
  } catch (err) {
    client.close();
    Logger.warn(`[Cache] Redis is unreachable (${(err as Error).message}); running without cache`);
    return null;
  }
  Logger.info("[Cache] Enabled (Redis)");
  return {
    get: (key) => client.get(key),
    set: (key, value, ttl) => client.set(key, value, "EX", Math.max(1, Math.ceil(ttl))),
  };
}

const store = await createStore();
let healthy = true;

function report(action: string, err: unknown) {
  const message = `[Cache] ${action} failed: ${(err as Error).message}`;
  if (healthy) Logger.warn(message);
  else Logger.debug(message);
  healthy = false;
}

export const Cache = {
  enabled: store !== null,

  async get(key: string): Promise<string | null> {
    if (!store) return null;
    try {
      const value = await store.get(key);
      healthy = true;
      Logger.debug(`[Cache] ${value === null ? "MISS" : "HIT"} ${key}`);
      return value;
    } catch (err) {
      report("Read", err);
      return null;
    }
  },

  async set(key: string, value: string, ttl: number): Promise<boolean> {
    if (!store) return false;
    try {
      await store.set(key, value, ttl);
      healthy = true;
      return true;
    } catch (err) {
      report("Write", err);
      return false;
    }
  },

  async getJson<T>(key: string): Promise<T | null> {
    const memory = memoryCache.get(key);
    if (memory && memory.expiresAt > Date.now()) {
      return parseJson<T>(memory.value);
    }

    const raw = await Cache.get(key);
    if (raw === null) return null;
    setMemory(key, raw, MEMORY_CACHE_MS / 1000);
    return parseJson<T>(raw);
  },

  async setJson(key: string, value: unknown, ttl: number): Promise<boolean> {
    const serialized = JSON.stringify(value);
    setMemory(key, serialized, ttl);
    return Cache.set(key, serialized, ttl);
  },

  async remember<T>(
    key: string,
    ttl: number,
    producer: () => Promise<T>,
  ): Promise<{ data: T; cached: boolean }> {
    const hit = await Cache.getJson<T>(key);
    if (hit !== null) return { data: hit, cached: true };

    const stale = memoryCache.get(key);
    const staleData =
      stale && stale.staleUntil > Date.now()
        ? parseJson<T>(stale.value)
        : null;
    const currentRequest = inFlight.get(key);
    if (currentRequest && staleData !== null) {
      return { data: staleData, cached: true };
    }
    if (currentRequest) {
      return (await currentRequest) as { data: T; cached: boolean };
    }

    if (staleData !== null) {
      const request = (async () => {
        try {
          const data = await producer();
          if (data !== null && data !== undefined) {
            await Cache.setJson(key, data, ttl);
          }
          return { data, cached: false };
        } catch (error) {
          Logger.warn(
            `[Cache] Refresh failed for ${key}; serving stale data: ${(error as Error).message}`,
          );
          return { data: staleData, cached: true };
        } finally {
          inFlight.delete(key);
        }
      })();
      inFlight.set(key, request);
      return { data: staleData, cached: true };
    }

    const request = (async () => {
      try {
        const data = await producer();
        if (data !== null && data !== undefined) {
          await Cache.setJson(key, data, ttl);
        }
        return { data, cached: false };
      } finally {
        inFlight.delete(key);
      }
    })();

    inFlight.set(key, request);
    return (await request) as { data: T; cached: boolean };
  },
};
