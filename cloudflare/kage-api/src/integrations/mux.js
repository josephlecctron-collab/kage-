/**
 * Mux video integration.
 *
 * Verified against Mux's current API documentation:
 *   - Direct uploads are created at POST https://api.mux.com/video/v1/uploads with
 *     HTTP Basic auth using the API token id and secret.
 *   - Signed playback uses an RS256 JWT with `sub` = playback id, `aud` = "v",
 *     `kid` = signing key id, and a required `exp`. Playback URLs are
 *     https://stream.mux.com/{playbackId}.m3u8?token={jwt}
 *   - Signed playback keys are a separate credential from the API token; Mux
 *     returns the private key base64-encoded.
 *
 * Nothing in this module creates an asset on its own. Upload creation is reachable
 * only from an administrator-authorized route, and ingest is the step that costs
 * money at Mux, so it is never triggered implicitly.
 */

import { ApiError, ErrorCodes, integrationNotConfigured, providerError } from '../errors.js';

const MUX_API_BASE = 'https://api.mux.com';
const PLAYBACK_HOST = 'https://stream.mux.com';
const DEFAULT_TOKEN_TTL_SECONDS = 900;
const MAX_TOKEN_TTL_SECONDS = 86400;

/* -------------------------------------------------------------------------- */
/* Encoding helpers                                                            */
/* -------------------------------------------------------------------------- */

export function bytesToBase64Url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlFromString(value) {
  return bytesToBase64Url(new TextEncoder().encode(value));
}

function base64ToBytes(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * Accepts either a PEM document or a base64-encoded PEM document (which is the shape
 * Mux returns for signing keys) and produces PKCS#8 DER bytes for WebCrypto.
 *
 * @param {string} raw
 * @returns {Uint8Array}
 */
export function privateKeyToDer(raw) {
  // A PEM pasted into a secret field often carries literal backslash-n sequences.
  let pem = raw.replace(/\\n/g, '\n').trim();

  // A base64-encoded PEM arrives as one long line with no PEM markers.
  if (!pem.includes('-----BEGIN')) {
    const decoded = new TextDecoder().decode(base64ToBytes(pem.replace(/\s+/g, '')));
    if (!decoded.includes('-----BEGIN')) {
      throw new ApiError({
        code: ErrorCodes.CONFIGURATION_INVALID,
        message: 'The Mux signing key could not be read.',
        status: 500,
        details: { field: 'MUX_SIGNING_PRIVATE_KEY' },
        logLevel: 'error',
      });
    }
    pem = decoded;
  }

  const body = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '');
  if (body === '') {
    throw new ApiError({
      code: ErrorCodes.CONFIGURATION_INVALID,
      message: 'The Mux signing key is empty.',
      status: 500,
      details: { field: 'MUX_SIGNING_PRIVATE_KEY' },
      logLevel: 'error',
    });
  }
  return base64ToBytes(body);
}

/* -------------------------------------------------------------------------- */
/* API client                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * @param {object} config Result of loadConfig().
 */
export function createMuxClient(config) {
  const assertConfigured = () => {
    if (!config.mux.configured) throw integrationNotConfigured('Mux');
  };

  const request = async (path, { method = 'GET', body } = {}) => {
    assertConfigured();
    const tokenId = config.getSecret('MUX_TOKEN_ID');
    const tokenSecret = config.getSecret('MUX_TOKEN_SECRET');
    if (!tokenId || !tokenSecret) throw integrationNotConfigured('Mux');

    const response = await fetch(`${MUX_API_BASE}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${btoa(`${tokenId}:${tokenSecret}`)}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    const text = await response.text();
    let payload = null;
    if (text !== '') {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      // Mux error bodies can echo request context; only the status and Mux's own
      // error type are surfaced, never the raw upstream message verbatim.
      throw providerError('Mux rejected the request.', {
        provider: 'mux',
        upstreamStatus: response.status,
        upstreamType: typeof payload?.error?.type === 'string' ? payload.error.type : undefined,
      });
    }

    return payload;
  };

  return {
    get configured() {
      return config.mux.configured;
    },

    /**
     * Creates a direct upload. The returned `url` is a one-time upload endpoint for the
     * caller's browser or upload tool; it does not publish anything.
     *
     * @param {{corsOrigin: string, passthrough?: string, timeoutSeconds?: number}} options
     */
    async createDirectUpload({ corsOrigin, passthrough, timeoutSeconds }) {
      const payload = await request('/video/v1/uploads', {
        method: 'POST',
        body: {
          cors_origin: corsOrigin,
          // Signed playback only. A public playback policy would let anyone with the
          // id stream the asset, which is not acceptable for licensed content.
          new_asset_settings: { playback_policies: ['signed'] },
          ...(passthrough ? { passthrough } : {}),
          ...(timeoutSeconds ? { timeout: timeoutSeconds } : {}),
        },
      });

      const data = payload?.data;
      if (!data?.id || !data?.url) {
        throw providerError('Mux returned an unexpected direct upload response.', { provider: 'mux' });
      }
      return {
        uploadId: data.id,
        uploadUrl: data.url,
        status: typeof data.status === 'string' ? data.status : 'created',
        timeoutSeconds: typeof data.timeout === 'number' ? data.timeout : null,
      };
    },

    /** @param {string} uploadId */
    async getUpload(uploadId) {
      const payload = await request(`/video/v1/uploads/${encodeURIComponent(uploadId)}`);
      const data = payload?.data;
      if (!data?.id) throw providerError('Mux returned an unexpected upload record.', { provider: 'mux' });
      return {
        uploadId: data.id,
        status: typeof data.status === 'string' ? data.status : null,
        assetId: typeof data.asset_id === 'string' ? data.asset_id : null,
      };
    },

    /** @param {string} assetId */
    async getAsset(assetId) {
      const payload = await request(`/video/v1/assets/${encodeURIComponent(assetId)}`);
      const data = payload?.data;
      if (!data?.id) throw providerError('Mux returned an unexpected asset record.', { provider: 'mux' });
      const playbackIds = Array.isArray(data.playback_ids) ? data.playback_ids : [];
      const signed = playbackIds.find((entry) => entry?.policy === 'signed');
      return {
        assetId: data.id,
        status: typeof data.status === 'string' ? data.status : null,
        playbackId: signed?.id ?? playbackIds[0]?.id ?? null,
        playbackPolicy: signed ? 'signed' : (playbackIds[0]?.policy ?? null),
        durationSeconds: typeof data.duration === 'number' ? data.duration : null,
      };
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Signed playback                                                             */
/* -------------------------------------------------------------------------- */

let signingKeyCache = null;

/**
 * Imports the signing key once per isolate. The key never leaves this closure and is
 * never placed on the config object or written to a log line.
 *
 * @param {object} config
 */
async function getSigningKey(config) {
  const keyId = config.getSecret('MUX_SIGNING_KEY_ID');
  const rawKey = config.getSecret('MUX_SIGNING_PRIVATE_KEY');
  if (!keyId || !rawKey) throw integrationNotConfigured('Mux signed playback');

  if (signingKeyCache && signingKeyCache.keyId === keyId && signingKeyCache.raw === rawKey) {
    return signingKeyCache;
  }

  const der = privateKeyToDer(rawKey);
  const key = await crypto.subtle.importKey(
    'pkcs8',
    der,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );

  signingKeyCache = { keyId, raw: rawKey, key };
  return signingKeyCache;
}

/**
 * Signs a playback JWT for a signed playback id.
 *
 * @param {object} config
 * @param {{playbackId: string, ttlSeconds?: number, nowSeconds?: number}} options
 * @returns {Promise<{token: string, expiresAt: string}>}
 */
export async function signPlaybackToken(config, { playbackId, ttlSeconds, nowSeconds }) {
  if (typeof playbackId !== 'string' || playbackId.trim() === '') {
    throw new ApiError({
      code: ErrorCodes.BAD_REQUEST,
      message: 'A playback id is required to sign a playback token.',
      status: 400,
      logLevel: 'warn',
    });
  }

  const { keyId, key } = await getSigningKey(config);

  const ttl = Math.min(
    Math.max(ttlSeconds ?? DEFAULT_TOKEN_TTL_SECONDS, 30),
    MAX_TOKEN_TTL_SECONDS,
  );
  const issuedAt = nowSeconds ?? Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + ttl;

  const header = { alg: 'RS256', typ: 'JWT', kid: keyId };
  const claims = { sub: playbackId, aud: 'v', exp: expiresAt, iat: issuedAt };

  const unsigned = `${base64UrlFromString(JSON.stringify(header))}.${base64UrlFromString(
    JSON.stringify(claims),
  )}`;
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(unsigned),
  );

  return {
    token: `${unsigned}.${bytesToBase64Url(new Uint8Array(signature))}`,
    expiresAt: new Date(expiresAt * 1000).toISOString(),
  };
}

/**
 * Builds the playback URL a client should load. The token is delivered in the query
 * string, which is how Mux's own players consume signed playback.
 *
 * @param {{playbackId: string, token: string}} options
 */
export function buildSignedPlaybackUrl({ playbackId, token }) {
  return `${PLAYBACK_HOST}/${encodeURIComponent(playbackId)}.m3u8?token=${encodeURIComponent(token)}`;
}
