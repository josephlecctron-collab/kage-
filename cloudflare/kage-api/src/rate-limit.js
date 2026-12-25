/**
 * Rate limiting.
 *
 * In-memory fixed-window counters. This needs no additional Cloudflare product, so it
 * cannot create usage charges, but it is per isolate: counters are neither global nor
 * durable, and they reset when an isolate is recycled. That is acceptable as abuse
 * friction on the Free plan and is reported honestly by `/api/v1/status`.
 *
 * To make limits global later, swap this implementation for Durable Objects or KV —
 * a separate product decision with its own cost profile.
 */

const MAX_TRACKED_CLIENTS = 10000;

/**
 * Fast, non-cryptographic hash used only as an in-memory bucket key. The raw client
 * address is never stored or logged.
 * @param {string} value
 */
export function hashClientId(value) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/**
 * @param {Request} request
 * @param {{CF?: {connectingIp?: string}}} [cf] Cloudflare request metadata.
 */
export function clientKey(request, cf) {
  const ip = cf?.connectingIp ?? request.headers.get('CF-Connecting-IP') ?? '';
  const key = ip.trim() === '' ? 'unidentified' : ip.trim();
  return hashClientId(key);
}

/**
 * @param {{windowSeconds: number, maxRequests: number, maxEntries?: number}} options
 */
export function createInMemoryRateLimiter({ windowSeconds, maxRequests, maxEntries = MAX_TRACKED_CLIENTS }) {
  /** @type {Map<string, {count: number, resetAt: number}>} */
  const buckets = new Map();

  const prune = (now) => {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
    // Still oversized: drop the oldest insertions (Map preserves insertion order).
    while (buckets.size > maxEntries) {
      const oldest = buckets.keys().next();
      if (oldest.done) break;
      buckets.delete(oldest.value);
    }
  };

  return {
    /**
     * @param {string} key
     * @param {number} [now] Milliseconds since epoch.
     */
    check(key, now = Date.now()) {
      const windowMs = windowSeconds * 1000;
      let bucket = buckets.get(key);

      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + windowMs };
        buckets.set(key, bucket);
      }

      bucket.count += 1;

      if (buckets.size > maxEntries) prune(now);

      const allowed = bucket.count <= maxRequests;
      const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

      return {
        allowed,
        limit: maxRequests,
        remaining: Math.max(0, maxRequests - bucket.count),
        resetSeconds,
        retryAfterSeconds: resetSeconds,
      };
    },

    /** Exposed for diagnostics only. */
    get size() {
      return buckets.size;
    },

    strategy: 'in-memory-per-isolate',
  };
}

/**
 * @param {{limit: number, remaining: number, resetSeconds: number, retryAfterSeconds?: number}} result
 * @param {boolean} rateLimited
 */
export function rateLimitHeaders(result, rateLimited = false) {
  const headers = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(result.resetSeconds),
  };
  if (rateLimited) headers['Retry-After'] = String(result.retryAfterSeconds ?? result.resetSeconds);
  return headers;
}
