interface CacheEntry<T> {
  expiresAt: number;
  staleUntil?: number;
  promise: Promise<T>;
}

const requestCache = new Map<string, CacheEntry<unknown>>();
const MAX_ACTIVE_REQUESTS = 4;
const RETRY_LIMIT = 0;
const STALE_TTL = 0;
const BASE_RETRY_DELAY = 350;
const MAX_RETRY_DELAY = 4000;
const CIRCUIT_WINDOW_MS = 30_000;
const CIRCUIT_FAILURES = 4;
const CIRCUIT_OPEN_MS = 20_000;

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

  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

const circuitByOrigin = new Map<string, { failures: number[]; openUntil: number }>();

function originOf(url: string) {
  try {
    return new URL(url).origin;
  } catch {
    return url;
  }
}

function circuitState(url: string) {
  const origin = originOf(url);
  const state = circuitByOrigin.get(origin);
  if (!state) return { origin, open: false as const };
  const now = Date.now();
  state.failures = state.failures.filter((time) => now - time < CIRCUIT_WINDOW_MS);
  const open = state.openUntil > now && state.failures.length >= CIRCUIT_FAILURES;
  if (!open && state.openUntil <= now && state.failures.length === 0) circuitByOrigin.delete(origin);
  return { origin, open, state };
}

function recordFailure(url: string) {
  const { origin } = circuitState(url);
  const state = circuitByOrigin.get(origin) ?? { failures: [], openUntil: 0 };
  state.failures.push(Date.now());
  state.failures = state.failures.filter((time) => Date.now() - time < CIRCUIT_WINDOW_MS);
  if (state.failures.length >= CIRCUIT_FAILURES) {
    state.openUntil = Date.now() + CIRCUIT_OPEN_MS;
  }
  circuitByOrigin.set(origin, state);
}

function recordSuccess(url: string) {
  circuitByOrigin.delete(originOf(url));
}

function isTransientError(cause: unknown) {
  return (
    !(cause instanceof RequestError) ||
    cause.status === 408 ||
    cause.status === 425 ||
    cause.status === 429 ||
    (cause.status !== undefined && cause.status >= 500)
  );
}

function retryAfter(response: Response, attempt: number) {
  const value = response.headers.get("Retry-After");
  if (value) {
    const seconds = Number(value);
    if (Number.isFinite(seconds)) return Math.min(MAX_RETRY_DELAY, Math.max(0, seconds * 1000));
    const date = Date.parse(value);
    if (!Number.isNaN(date)) return Math.min(MAX_RETRY_DELAY, Math.max(0, date - Date.now()));
  }
  const base = Math.min(MAX_RETRY_DELAY, BASE_RETRY_DELAY * 2 ** attempt);
  const jitter = base * (0.2 + Math.random() * 0.3);
  return Math.round(base + jitter);
}

function wait(milliseconds: number) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function withRequestSlot<T>(load: () => Promise<T>, signal: AbortSignal): Promise<T> {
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

async function fetchJsonWithRetry<T>(url: string, timeoutMs: number): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    const circuit = circuitState(url);
    if (circuit.open) {
      throw new RequestError(`Circuit breaker open for ${circuit.origin}`, 503);
    }

    let response: Response;
    const signal = AbortSignal.timeout(timeoutMs);
    try {
      response = await withRequestSlot(
        () => fetch(url, { signal, headers: { Accept: "application/json" } }),
        signal,
      );
    } catch (cause) {
      if (signal.aborted) {
        const timeoutError = new RequestError(`API request timed out for ${new URL(url).pathname}`, 408);
        recordFailure(url);
        if (attempt >= RETRY_LIMIT) throw timeoutError;
        await wait(retryAfter(new Response(null, { status: 503 }), attempt));
        continue;
      }
      recordFailure(url);
      if (attempt >= RETRY_LIMIT) throw cause;
      await wait(Math.min(MAX_RETRY_DELAY, BASE_RETRY_DELAY * 2 ** attempt));
      continue;
    }

    if (response.ok) {
      try {
        const data = (await response.json()) as T;
        recordSuccess(url);
        return data;
      } catch {
        recordFailure(url);
        throw new RequestError(`The API returned invalid JSON for ${new URL(url).pathname}`, response.status);
      }
    }

    let message = `API request failed with HTTP ${response.status}`;
    try {
      const body = (await response.clone().json()) as { message?: string; error?: string };
      if (typeof body?.message === "string" && body.message) message = body.message;
      else if (typeof body?.error === "string" && body.error) message = body.error;
    } catch {
      // ignore body parse errors
    }
    const error = new RequestError(message, response.status);
    if (response.status >= 500 || response.status === 429 || response.status === 408) {
      recordFailure(url);
    }
    if (!isTransientError(error) || attempt >= RETRY_LIMIT) throw error;

    await response.body?.cancel().catch(() => undefined);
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
    cached && cached.staleUntil !== undefined && cached.staleUntil > Date.now()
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

export function fetchJson<T>(url: string, ttl = 60_000, timeoutMs = 8_000): Promise<T> {
  return cachedRequest(requestCache, url, () => fetchJsonWithRetry<T>(url, timeoutMs), ttl, isTransientError);
}
