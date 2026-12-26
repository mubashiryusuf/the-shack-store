/**
 * Fixed-window in-memory rate limiter. Best-effort on serverless (each warm
 * instance has its own memory) — sufficient to slow down abuse of login,
 * checkout and newsletter endpoints on a small store. Swap the store for
 * Redis/Upstash when traffic grows; the interface stays the same.
 */
type Bucket = { count: number; resetAt: number };
const globalStore = globalThis as unknown as { __rateLimit?: Map<string, Bucket> };
const store: Map<string, Bucket> = globalStore.__rateLimit ?? new Map();
globalStore.__rateLimit = store;

export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number };

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateLimitResult {
  if (store.size > 10_000) {
    for (const [k, b] of store) if (b.resetAt <= now) store.delete(k);
  }
  const bucket = store.get(key);
  if (!bucket || bucket.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  bucket.count += 1;
  const allowed = bucket.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - bucket.count),
    retryAfterSeconds: allowed ? 0 : Math.ceil((bucket.resetAt - now) / 1000),
  };
}

export function resetRateLimits() {
  store.clear();
}

/**
 * Client IP for rate limiting, taken only from values a client cannot forge:
 * - Netlify's edge sets `x-nf-client-connection-ip` (it overwrites any client value).
 * - Otherwise the RIGHT-most `x-forwarded-for` hop, which is appended by the
 *   nearest proxy / the Next.js server itself. Left-most hops are client-controlled.
 */
export function clientIp(headers: Headers): string {
  const netlify = headers.get("x-nf-client-connection-ip")?.trim();
  if (netlify) return netlify;
  const hops = headers.get("x-forwarded-for")?.split(",").map((h) => h.trim()).filter(Boolean) ?? [];
  return hops.at(-1) || "unknown";
}

/** Current count for a key without incrementing it (0 when absent/expired). */
export function peekCount(key: string, now = Date.now()): number {
  const bucket = store.get(key);
  return bucket && bucket.resetAt > now ? bucket.count : 0;
}

/** Remove a key (e.g. clear failed-login counter after a successful login). */
export function clearKey(key: string): void {
  store.delete(key);
}
