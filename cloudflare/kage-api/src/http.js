/** Response helpers. All API responses are JSON and must never be cached. */

export const BASE_HEADERS = Object.freeze({
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store, max-age=0',
});

/**
 * @param {unknown} body
 * @param {{status?: number, headers?: Record<string, string>}} [options]
 * @returns {Response}
 */
export function json(body, { status = 200, headers = {} } = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...BASE_HEADERS,
      ...headers,
    },
  });
}

export function empty({ status = 204, headers = {} } = {}) {
  return new Response(null, { status, headers: { ...BASE_HEADERS, ...headers } });
}

/**
 * Success envelope. Keeps room for pagination or metadata without breaking clients.
 * @param {unknown} data
 * @param {{requestId: string, status?: number, headers?: Record<string, string>}} options
 */
export function success(data, { requestId, status = 200, headers = {} }) {
  return json({ data, meta: { requestId } }, { status, headers });
}
