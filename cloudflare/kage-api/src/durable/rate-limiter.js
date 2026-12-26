/**
 * Global rate limiter Durable Object.
 *
 * The previous per-isolate counter could not enforce anything: each isolate kept its
 * own map, so a burst spread across isolates produced zero denials in testing.
 *
 * This object fixes that by serializing every counted request through one instance.
 * Durable Objects process requests one at a time per object, so the counter is a
 * single authoritative sequence rather than many partial views. Cloudflare documents
 * Durable Objects as the supported way to get a strict limit across locations, and
 * SQLite-backed Durable Objects are available on the Workers Free plan with no
 * billing — exceeding the free allowance fails operations instead of invoicing.
 *
 * Trade-offs, stated plainly:
 *   - One object is a throughput ceiling (soft limit ~1,000 req/s per object) and a
 *     single point of contention. That is far above this API's free-tier traffic, but
 *     it is a ceiling, not infinite.
 *   - Counters live in object memory and are persisted once per key per window. If the
 *     object is evicted mid-window, counts since the last persist are lost, so limits
 *     can be momentarily looser. Limits are abuse friction, not an accounting ledger.
 *   - Each request here consumes Durable Object requests from the same 100,000/day
 *     free allowance as Worker requests.
 */

const MAX_KEY_LENGTH = 200;
const MAX_BUCKETS = 50_000;

export class RateLimiter {
  /**
   * @param {DurableObjectState} state
   * @param {Record<string, unknown>} _env
   */
  constructor(state, _env) {
    this.state = state;
    /** @type {Map<string, {count: number, resetAt: number}>} */
    this.buckets = new Map();
  }

  /**
   * @param {Request} request
   * @returns {Promise<Response>}
   */
  async fetch(request) {
    let payload;
    try {
      payload = await request.json();
    } catch {
      return Response.json({ error: 'invalid-json' }, { status: 400 });
    }

    const key = typeof payload?.key === 'string' ? payload.key : '';
    const limit = Number.isInteger(payload?.limit) ? payload.limit : 0;
    const windowSeconds = Number.isInteger(payload?.windowSeconds) ? payload.windowSeconds : 0;

    if (key === '' || key.length > MAX_KEY_LENGTH) {
      return Response.json({ error: 'invalid-key' }, { status: 400 });
    }
    if (limit <= 0 || windowSeconds <= 0) {
      return Response.json({ error: 'invalid-limit' }, { status: 400 });
    }

    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const storageKey = `b:${key}`;

    let bucket = this.buckets.get(key);

    if (!bucket) {
      // Cold object: recover the window start written when this key was first seen.
      const stored = await this.state.storage.get(storageKey);
      if (stored && typeof stored.resetAt === 'number' && stored.resetAt > now) {
        bucket = { count: typeof stored.count === 'number' ? stored.count : 0, resetAt: stored.resetAt };
      } else {
        bucket = { count: 0, resetAt: now + windowMs };
        // One write per key per window keeps storage usage negligible on the free tier.
        await this.state.storage.put(storageKey, { count: 0, resetAt: bucket.resetAt });
      }
      this.buckets.set(key, bucket);
    } else if (bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
      await this.state.storage.put(storageKey, { count: 0, resetAt: bucket.resetAt });
    }

    bucket.count += 1;

    if (this.buckets.size > MAX_BUCKETS) {
      for (const [candidate, entry] of this.buckets) {
        if (entry.resetAt <= now) this.buckets.delete(candidate);
      }
      while (this.buckets.size > MAX_BUCKETS) {
        const oldest = this.buckets.keys().next();
        if (oldest.done) break;
        this.buckets.delete(oldest.value);
      }
    }

    const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));

    return Response.json({
      allowed: bucket.count <= limit,
      limit,
      remaining: Math.max(0, limit - bucket.count),
      resetSeconds,
    });
  }
}
