export const DATA_CACHE_TTL_MS = 10 * 60 * 1000; // 10 menit

interface CacheEntry<T = unknown> {
  value: T;
  fetchedAt: number;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function getCachedData<T>(key: string): T | undefined {
  const entry = memoryCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function getCacheTimestamp(key: string): number | null {
  const entry = memoryCache.get(key);
  if (!entry || Date.now() > entry.expiresAt) return null;
  return entry.fetchedAt;
}

export function setCachedData<T>(
  key: string,
  value: T,
  ttlMs = DATA_CACHE_TTL_MS
): void {
  const now = Date.now();
  memoryCache.set(key, {
    value,
    fetchedAt: now,
    expiresAt: now + ttlMs,
  });
}

export async function fetchWithCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { ttlMs?: number; force?: boolean }
): Promise<T> {
  const ttlMs = options?.ttlMs ?? DATA_CACHE_TTL_MS;
  const force = options?.force ?? false;

  if (!force) {
    const cached = getCachedData<T>(key);
    if (cached !== undefined) {
      return cached;
    }
    const existingFlight = inFlightRequests.get(key);
    if (existingFlight) {
      return existingFlight as Promise<T>;
    }
  }

  const promise = fetcher()
    .then((result) => {
      setCachedData(key, result, ttlMs);
      return result;
    })
    .finally(() => {
      if (inFlightRequests.get(key) === promise) {
        inFlightRequests.delete(key);
      }
    });

  inFlightRequests.set(key, promise);
  return promise;
}

export function invalidateCacheByPrefix(prefix: string): void {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
  for (const key of inFlightRequests.keys()) {
    if (key.startsWith(prefix)) {
      inFlightRequests.delete(key);
    }
  }
}

export function clearAllDataCache(): void {
  memoryCache.clear();
  inFlightRequests.clear();
}
