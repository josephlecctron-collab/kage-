/**
 * Mux webhook signature verification.
 *
 * Per Mux's documentation, every webhook carries a `Mux-Signature` header shaped like
 * `t=<unix seconds>,v1=<hex hmac>`. The signed payload is `<t>.<raw request body>`,
 * hashed with HMAC-SHA256 and hex-encoded, and the timestamp must be recent (Mux's
 * SDKs default to a 5 minute tolerance).
 *
 * Two details matter and are easy to get wrong:
 *   1. The signature covers the raw bytes. Parsing JSON and re-serializing changes the
 *      bytes and breaks verification, so callers must pass the untouched body text.
 *   2. Comparison must be constant-time, and a stale timestamp must be rejected even
 *      when the signature is valid, otherwise a captured request replays forever.
 *
 * This module is intentionally free of I/O so it can be exercised directly in tests.
 */

const DEFAULT_TOLERANCE_SECONDS = 300;

/** Constant-time string comparison for equal-length hex digests. */
export function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Parses a `Mux-Signature` header.
 * @param {string|null} header
 * @returns {{timestamp: number|null, signatures: string[]}}
 */
export function parseSignatureHeader(header) {
  if (typeof header !== 'string' || header.trim() === '') {
    return { timestamp: null, signatures: [] };
  }

  let timestamp = null;
  const signatures = [];

  for (const part of header.split(',')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name === 't') {
      const parsed = Number.parseInt(value, 10);
      if (Number.isFinite(parsed)) timestamp = parsed;
    } else if (name === 'v1' && value !== '') {
      signatures.push(value.toLowerCase());
    }
  }

  return { timestamp, signatures };
}

/**
 * Verifies a Mux webhook.
 *
 * @param {object} options
 * @param {string} options.rawBody Untouched request body text.
 * @param {string|null} options.signatureHeader Value of the `Mux-Signature` header.
 * @param {string} options.secret Webhook signing secret.
 * @param {number} [options.nowSeconds] Current time in seconds, injectable for tests.
 * @param {number} [options.toleranceSeconds]
 * @returns {Promise<{valid: boolean, reason?: string}>}
 */
export async function verifyMuxSignature({
  rawBody,
  signatureHeader,
  secret,
  nowSeconds,
  toleranceSeconds = DEFAULT_TOLERANCE_SECONDS,
}) {
  if (typeof secret !== 'string' || secret === '') return { valid: false, reason: 'missing-secret' };
  if (typeof rawBody !== 'string') return { valid: false, reason: 'missing-body' };

  const { timestamp, signatures } = parseSignatureHeader(signatureHeader);
  if (timestamp === null) return { valid: false, reason: 'missing-timestamp' };
  if (signatures.length === 0) return { valid: false, reason: 'missing-signature' };

  const now = nowSeconds ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > toleranceSeconds) {
    return { valid: false, reason: 'timestamp-out-of-tolerance' };
  }

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${timestamp}.${rawBody}`),
  );
  const expected = toHex(digest);

  const matched = signatures.some((candidate) => timingSafeEqualHex(candidate, expected));
  return matched ? { valid: true } : { valid: false, reason: 'signature-mismatch' };
}
