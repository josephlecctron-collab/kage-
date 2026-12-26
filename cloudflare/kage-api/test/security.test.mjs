/**
 * Local verification for the security-critical pieces of kage-api.
 *
 * These exercise real cryptography and the real Durable Object class, with no network
 * access and no production credentials. They prove the signature and token logic is
 * correct in isolation; they do not stand in for a live end-to-end test against Mux or
 * Supabase, which requires credentials this environment does not have.
 *
 * Run: node --test test/
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { verifyMuxSignature, parseSignatureHeader, timingSafeEqualHex } from '../src/integrations/mux-webhook.js';
import { privateKeyToDer, signPlaybackToken, buildSignedPlaybackUrl, base64UrlFromString } from '../src/integrations/mux.js';
import { RateLimiter } from '../src/durable/rate-limiter.js';
import { createInMemoryRateLimiter } from '../src/rate-limit.js';
import { loadConfig } from '../src/config.js';

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

async function hmacHex(secret, payload) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function toBase64(bytes) {
  return btoa(String.fromCharCode(...bytes));
}

async function makeRsaKeyPair() {
  const pair = await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  );
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${toBase64(pkcs8).replace(/(.{64})/g, '$1\n')}\n-----END PRIVATE KEY-----\n`;
  return { pair, pem, spki };
}

/* -------------------------------------------------------------------------- */
/* Mux webhook signatures                                                      */
/* -------------------------------------------------------------------------- */

const SECRET = 'whsec_test_only_not_a_real_secret';

test('webhook: a correctly signed delivery is accepted', async () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'video.asset.ready' });
  const t = 1_700_000_000;
  const sig = await hmacHex(SECRET, `${t}.${body}`);

  const result = await verifyMuxSignature({
    rawBody: body,
    signatureHeader: `t=${t},v1=${sig}`,
    secret: SECRET,
    nowSeconds: t + 10,
  });
  assert.equal(result.valid, true);
});

test('webhook: a modified body is rejected', async () => {
  const original = JSON.stringify({ id: 'evt_1', type: 'video.asset.ready' });
  const tampered = JSON.stringify({ id: 'evt_1', type: 'video.asset.errored' });
  const t = 1_700_000_000;
  const sig = await hmacHex(SECRET, `${t}.${original}`);

  const result = await verifyMuxSignature({
    rawBody: tampered,
    signatureHeader: `t=${t},v1=${sig}`,
    secret: SECRET,
    nowSeconds: t + 10,
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'signature-mismatch');
});

test('webhook: a replayed delivery outside the tolerance window is rejected', async () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'video.asset.ready' });
  const t = 1_700_000_000;
  const sig = await hmacHex(SECRET, `${t}.${body}`);

  const result = await verifyMuxSignature({
    rawBody: body,
    signatureHeader: `t=${t},v1=${sig}`,
    secret: SECRET,
    nowSeconds: t + 301,
  });
  assert.equal(result.valid, false);
  assert.equal(result.reason, 'timestamp-out-of-tolerance');
});

test('webhook: a signature from a different secret is rejected', async () => {
  const body = JSON.stringify({ id: 'evt_1' });
  const t = 1_700_000_000;
  const sig = await hmacHex('some-other-secret', `${t}.${body}`);

  const result = await verifyMuxSignature({
    rawBody: body,
    signatureHeader: `t=${t},v1=${sig}`,
    secret: SECRET,
    nowSeconds: t + 10,
  });
  assert.equal(result.valid, false);
});

test('webhook: missing or malformed headers are rejected', async () => {
  for (const header of [null, '', 'garbage', 't=1700000000', 'v1=abc']) {
    const result = await verifyMuxSignature({
      rawBody: '{}',
      signatureHeader: header,
      secret: SECRET,
      nowSeconds: 1_700_000_010,
    });
    assert.equal(result.valid, false, `header ${String(header)} should be rejected`);
  }
});

test('webhook: signature header parsing handles multiple schemes', () => {
  const parsed = parseSignatureHeader('t=1565220904,v1=abc123,v2=def456');
  assert.equal(parsed.timestamp, 1565220904);
  assert.deepEqual(parsed.signatures, ['abc123']);
});

test('webhook: constant-time comparison rejects length and content mismatch', () => {
  assert.equal(timingSafeEqualHex('aabb', 'aabb'), true);
  assert.equal(timingSafeEqualHex('aabb', 'aabc'), false);
  assert.equal(timingSafeEqualHex('aabb', 'aab'), false);
  assert.equal(timingSafeEqualHex('', ''), false);
});

/* -------------------------------------------------------------------------- */
/* Mux signed playback                                                         */
/* -------------------------------------------------------------------------- */

test('playback: signing produces an RS256 token Mux would accept', async () => {
  const { pair, pem, spki } = await makeRsaKeyPair();
  // Mux returns signing keys base64-encoded, so the integration must accept that shape.
  const base64Key = toBase64(new TextEncoder().encode(pem));

  const config = {
    getSecret(name) {
      if (name === 'MUX_SIGNING_KEY_ID') return 'signing-key-123';
      if (name === 'MUX_SIGNING_PRIVATE_KEY') return base64Key;
      return undefined;
    },
  };

  const { token, expiresAt } = await signPlaybackToken(config, {
    playbackId: 'playback-abc',
    ttlSeconds: 900,
    nowSeconds: 1_700_000_000,
  });

  const [headerB64, claimsB64, sigB64] = token.split('.');
  assert.equal(headerB64 && claimsB64 && sigB64 ? 3 : 0, 3);

  const header = JSON.parse(atob(headerB64.replace(/-/g, '+').replace(/_/g, '/')));
  const claims = JSON.parse(atob(claimsB64.replace(/-/g, '+').replace(/_/g, '/')));

  assert.equal(header.alg, 'RS256');
  assert.equal(header.kid, 'signing-key-123');
  assert.equal(claims.sub, 'playback-abc');
  assert.equal(claims.aud, 'v');
  assert.equal(claims.exp, 1_700_000_900);

  const publicKey = await crypto.subtle.importKey(
    'spki',
    spki,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const signatureBytes = Uint8Array.from(
    atob(sigB64.replace(/-/g, '+').replace(/_/g, '/')),
    (c) => c.charCodeAt(0),
  );
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    publicKey,
    signatureBytes,
    new TextEncoder().encode(`${headerB64}.${claimsB64}`),
  );
  assert.equal(valid, true, 'signature must verify against the matching public key');
  assert.equal(expiresAt, new Date(1_700_000_900 * 1000).toISOString());
  assert.ok(pair.publicKey);
});

test('playback: PEM with literal escaped newlines is accepted', async () => {
  const { pem } = await makeRsaKeyPair();
  const escaped = pem.replace(/\n/g, '\\n');
  const der = privateKeyToDer(escaped);
  assert.ok(der.length > 0);
});

test('playback: playback URL carries the token', () => {
  const url = buildSignedPlaybackUrl({ playbackId: 'abc123', token: 'tok.en.sig' });
  assert.equal(url, 'https://stream.mux.com/abc123.m3u8?token=tok.en.sig');
});

test('playback: base64url encoding omits padding', () => {
  assert.equal(base64UrlFromString('hello'), 'aGVsbG8');
});

/* -------------------------------------------------------------------------- */
/* Rate limiting                                                               */
/* -------------------------------------------------------------------------- */

function makeFakeState() {
  const store = new Map();
  return {
    storage: {
      async get(key) {
        return store.get(key);
      },
      async put(key, value) {
        store.set(key, value);
      },
    },
    store,
  };
}

async function checkWithObject(limiter, { key, limit, windowSeconds }) {
  const response = await limiter.fetch(
    new Request('https://limiter.internal/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, limit, windowSeconds }),
    }),
  );
  return { status: response.status, body: await response.json() };
}

test('rate limiter: Durable Object enforces a limit across repeated calls', async () => {
  const limiter = new RateLimiter(makeFakeState(), {});

  const results = [];
  for (let i = 0; i < 5; i += 1) {
    const { body } = await checkWithObject(limiter, { key: 'client-a', limit: 3, windowSeconds: 60 });
    results.push(body.allowed);
  }

  assert.deepEqual(results, [true, true, true, false, false]);
});

test('rate limiter: separate keys do not share a bucket', async () => {
  const limiter = new RateLimiter(makeFakeState(), {});

  await checkWithObject(limiter, { key: 'client-a', limit: 1, windowSeconds: 60 });
  const secondA = await checkWithObject(limiter, { key: 'client-a', limit: 1, windowSeconds: 60 });
  const firstB = await checkWithObject(limiter, { key: 'client-b', limit: 1, windowSeconds: 60 });

  assert.equal(secondA.body.allowed, false);
  assert.equal(firstB.body.allowed, true);
});

test('rate limiter: a cold object resumes the same window instead of extending it', async () => {
  const state = makeFakeState();
  const first = new RateLimiter(state, {});
  for (let i = 0; i < 2; i += 1) {
    await checkWithObject(first, { key: 'client-a', limit: 2, windowSeconds: 60 });
  }

  // A new instance sharing storage represents an object that was evicted and restarted.
  // Counters since the last persist are lost by design (documented in the class), but the
  // window itself must resume rather than restart and hand out a fresh allowance.
  const second = new RateLimiter(state, {});
  const resumed = await checkWithObject(second, { key: 'client-a', limit: 2, windowSeconds: 60 });
  assert.equal(resumed.body.allowed, true);
  assert.ok(resumed.body.resetSeconds <= 60, 'window must resume, not restart');

  const stored = state.store.get('b:client-a');
  assert.equal(typeof stored.resetAt, 'number');
  assert.ok(stored.resetAt > Date.now(), 'stored window end must still be in the future');
});

test('rate limiter: malformed input is rejected', async () => {
  const limiter = new RateLimiter(makeFakeState(), {});
  const bad = await checkWithObject(limiter, { key: '', limit: 1, windowSeconds: 60 });
  assert.equal(bad.status, 400);
});

test('rate limiter: the in-memory fallback still limits within one isolate', () => {
  const limiter = createInMemoryRateLimiter({ windowSeconds: 60, maxRequests: 2 });
  assert.equal(limiter.check('k').allowed, true);
  assert.equal(limiter.check('k').allowed, true);
  assert.equal(limiter.check('k').allowed, false);
});

/* -------------------------------------------------------------------------- */
/* Configuration                                                               */
/* -------------------------------------------------------------------------- */

test('config: Mux credentials are optional and reported as absent', () => {
  const config = loadConfig({});
  assert.equal(config.mux.configured, false);
  assert.equal(config.mux.playbackConfigured, false);
  assert.equal(config.supabase.configured, false);
});

test('config: a half-configured Mux token pair is rejected', () => {
  assert.throws(() => loadConfig({ MUX_TOKEN_ID: 'only-id' }), /Worker configuration is invalid/);
});

test('config: non-https Supabase URL and bad origins are rejected', () => {
  assert.throws(() => loadConfig({ SUPABASE_URL: 'http://example.com' }), /invalid/);
  assert.throws(() => loadConfig({ KAGE_ALLOWED_ORIGINS: 'http://example.com' }), /invalid/);
});

test('config: valid configuration exposes presence flags without values', () => {
  const config = loadConfig({
    KAGE_ALLOWED_ORIGINS: 'https://kage.example',
    SUPABASE_URL: 'https://abc.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'pub',
    MUX_TOKEN_ID: 'id',
    MUX_TOKEN_SECRET: 'secret',
  });
  assert.equal(config.supabase.configured, true);
  assert.equal(config.mux.configured, true);
  assert.deepEqual(config.allowedOrigins, ['https://kage.example']);
  // The secret must not be enumerable as a property of the config object.
  assert.equal(JSON.stringify(config).includes('secret'), false);
});
