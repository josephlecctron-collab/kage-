/**
 * CORS.
 *
 * Exact-origin allowlist only. No wildcard, and no credentialed requests: KAGE's
 * browser client authenticates with a bearer token, so `Access-Control-Allow-
 * Credentials` stays off. If cookie-based sessions are ever added, this must be
 * revisited deliberately rather than by widening the policy here.
 */

export const ALLOWED_METHODS = 'GET, POST, OPTIONS';
export const ALLOWED_HEADERS = 'Content-Type, Authorization, X-Request-Id';
export const EXPOSED_HEADERS = 'X-Request-Id, X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, Retry-After';
const MAX_AGE_SECONDS = '600';

/**
 * @param {Request} request
 * @param {{allowedOrigins: readonly string[]}} config
 * @returns {{origin: string|null, allowed: boolean, headers: Record<string,string>}}
 */
export function resolveCors(request, config) {
  const origin = request.headers.get('Origin');

  // Non-browser clients send no Origin. Nothing to negotiate, nothing to allow.
  if (!origin) return { origin: null, allowed: true, headers: {} };

  if (!config.allowedOrigins.includes(origin)) {
    return { origin, allowed: false, headers: { Vary: 'Origin' } };
  }

  return {
    origin,
    allowed: true,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': ALLOWED_METHODS,
      'Access-Control-Allow-Headers': ALLOWED_HEADERS,
      'Access-Control-Expose-Headers': EXPOSED_HEADERS,
      'Access-Control-Max-Age': MAX_AGE_SECONDS,
      Vary: 'Origin',
    },
  };
}

/** @param {Record<string,string>} corsHeaders */
export function preflightHeaders(corsHeaders) {
  return {
    ...corsHeaders,
    'Content-Type': 'text/plain; charset=utf-8',
    'Access-Control-Allow-Methods': ALLOWED_METHODS,
    'Access-Control-Allow-Headers': ALLOWED_HEADERS,
    'Cache-Control': 'no-store, max-age=0',
  };
}

/** @param {Request} request */
export function isPreflight(request) {
  return request.method === 'OPTIONS';
}
