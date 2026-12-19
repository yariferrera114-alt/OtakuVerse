interface CacheEntry<T> {
  expiresAt: number;
  staleUntil?: number;
  promise: Promise<T>;
}

const requestCache = new Map<string, CacheEntry<unknown>>();
const MAX_ACTIVE_REQUESTS = 6;
const RETRY_LIMIT = 1;
const STALE_TTL = 15 * 60 * 1000;
const BASE_RETRY_DELAY = 400;

let activeRequests = 0;
interface QueuedRequest {
  signal: AbortSignal;
  resolve: () => void;
  reject: (cause: unknown) => void;
  onAbort: () => void;
}

const requestQueue: QueuedRequest[] = [];

export class RequestError extends Error {
  readonly status?: number;

  constructor(
    message: string,
    status?: number,
  ) {
    super(message);
    this.status = status;
  }
}

function isTransientError(cause: unknown) {
  return (
    !(cause instanceof RequestError) ||
    cause.status === 429 ||
    (cause.status !== undefined &&
      cause.status >= 500 &&
      cause.status !== 502)
  );
}

function retryAfter(response: Response, attempt: number) {
  const value = response.headers.get("Retry-After");
  if (value) {
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    const date = Date.parse(value);
    if (!Number.isNaN(date)) return Math.max(0, date - Date.now());
  }
  return BASE_RETRY_DELAY * 2 ** attempt;
}

function wait(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function withRequestSlot<T>(
  load: () => Promise<T>,
  signal: AbortSignal,
): Promise<T> {
  if (activeRequests >= MAX_ACTIVE_REQUESTS) {
    await new Promise<void>((resolve, reject) => {
      const onAbort = () => {
        const index = requestQueue.indexOf(waiter);
        if (index >= 0) requestQueue.splice(index, 1);
        waiter.reject(signal.reason);
      };
      const waiter: QueuedRequest = {
        signal,
        resolve: () => {
          signal.removeEventListener("abort", onAbort);
          resolve();
        },
        reject: (cause) => {
          signal.removeEventListener("abort", onAbort);
          reject(cause);
        },
        onAbort,
      };
      requestQueue.push(waiter);
      if (signal.aborted) onAbort();
      else signal.addEventListener("abort", onAbort, { once: true });
    });
  }
  if (signal.aborted) throw signal.reason;

  activeRequests += 1;
  try {
    return await load();
  } finally {
    activeRequests -= 1;
    const next = requestQueue.shift();
    if (next) next.resolve();
  }
}

async function fetchJsonWithRetry<T>(
  url: string,
  timeoutMs: number,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    let response: Response;
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      response = await withRequestSlot(
        () => fetch(url, { signal }),
        signal,
      );
    } catch (cause) {
      if (signal.aborted || attempt >= RETRY_LIMIT) throw cause;
      await wait(BASE_RETRY_DELAY * 2 ** attempt);
      continue;
    }

    if (response.ok) {
      try {
        return (await response.json()) as T;
      } catch {
        throw new RequestError(
          `The API returned invalid JSON for ${new URL(url).pathname}`,
          response.status,
        );
      }
    }

    const error = new RequestError(
      `API request failed with HTTP ${response.status}`,
      response.status,
    );
    if (!isTransientError(error) || attempt >= RETRY_LIMIT) throw error;

    await response.body?.cancel();
    await wait(retryAfter(response, attempt));
  }
}

export function cachedRequest<T>(
  cache: Map<string, CacheEntry<unknown>>,
  key: string,
  load: () => Promise<T>,
  ttl = 5 * 60 * 1000,
  shouldUseStale: (cause: unknown) => boolean = () => true,
): Promise<T> {
  const cached = cache.get(key) as CacheEntry<T> | undefined;
  if (cached && cached.expiresAt > Date.now()) return cached.promise;

  const stale =
    cached &&
    cached.staleUntil !== undefined &&
    cached.staleUntil > Date.now()
      ? cached
      : undefined;
  const entry: CacheEntry<T> = {
    expiresAt: Date.now() + ttl,
    staleUntil: Date.now() + ttl + STALE_TTL,
    promise: Promise.resolve().then(load),
  };
  entry.promise = entry.promise.catch<T>((cause: unknown) => {
    if (stale && shouldUseStale(cause)) {
      if (cache.get(key) === entry) cache.set(key, stale);
      return stale.promise;
    }
    if (cache.get(key) === entry) cache.delete(key);
    throw cause;
  });
  cache.set(key, entry);
  if (cache.size > 250) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined && oldestKey !== key) cache.delete(oldestKey);
  }
  return entry.promise;
}

export function fetchJson<T>(
  url: string,
  ttl = 60_000,
  timeoutMs = 15_000,
): Promise<T> {
  return cachedRequest(
    requestCache,
    url,
    () => fetchJsonWithRetry<T>(url, timeoutMs),
    ttl,
    isTransientError,
  );
}
