// packages/security/rate-limiter.ts
// In-memory token buckets. Each server instance keeps its own, which is enough to blunt
// bursts; put a shared limiter in front for strict global quotas.

interface TokenBucket {
  tokens: number;
  updatedAt: number;
  windowMs: number;
}

const MAX_BUCKETS = 50_000;
const buckets = new Map<string, TokenBucket>();

const cleanup = setInterval(() => {
  const now = Date.now();
  buckets.forEach((bucket, key) => {
    if (now - bucket.updatedAt > bucket.windowMs * 2) buckets.delete(key);
  });
}, 60_000);
cleanup.unref?.();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/** Takes one token from the bucket for `key`, which refills to `limit` over `windowMs`. */
export function takeToken(key: string, limit: number, windowMs = 60_000): RateLimitResult {
  const now = Date.now();
  const refillPerMs = limit / windowMs;
  const bucket = buckets.get(key) ?? { tokens: limit, updatedAt: now, windowMs };

  bucket.tokens = Math.min(limit, bucket.tokens + (now - bucket.updatedAt) * refillPerMs);
  bucket.updatedAt = now;
  bucket.windowMs = windowMs;

  const allowed = bucket.tokens >= 1;
  if (allowed) bucket.tokens -= 1;

  if (!buckets.has(key) && buckets.size >= MAX_BUCKETS) {
    const oldest = buckets.keys().next().value;
    if (oldest !== undefined) buckets.delete(oldest);
  }
  buckets.set(key, bucket);

  return {
    allowed,
    remaining: Math.floor(bucket.tokens),
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((1 - bucket.tokens) / refillPerMs / 1000)),
  };
}

export function resetRateLimits(): void {
  buckets.clear();
}
