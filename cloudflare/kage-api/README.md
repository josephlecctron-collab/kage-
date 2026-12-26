# kage-api — Cloudflare Worker

KAGE's API on Cloudflare Workers (Free plan only).

## What this Worker provides

- `GET /health` — liveness for the Worker itself (never rate limited).
- `GET /api/v1/health` — same check under the versioned surface.
- `GET /api/v1` — index of available v1 endpoints.
- `GET /api/v1/status` — non-sensitive status: configured integrations, rate-limit
  strategy, API versions. Never returns secret values.
- `GET /api/v1/auth/me` — verifies a Supabase access token and returns the caller's
  identity plus any administrator grants.
- `GET /api/v1/catalog/titles` — published titles, read through the RLS-scoped
  Supabase client.
- `POST /api/v1/episodes/:episodeId/playback` — issues a signed Mux playback URL only
  when the episode and title are published, streaming distribution rights are
  recorded, and a ready playback source exists.
- `POST /api/v1/admin/video/uploads` — administrator-only Mux direct-upload creation,
  recorded in Supabase.
- `GET /api/v1/admin/video/uploads/:recordId` — administrator-only upload processing
  status.
- `POST /api/v1/webhooks/mux` — Mux webhook receiver, signature verified over the raw
  request body.

Foundation components: versioned routing with path parameters, CORS allowlist,
environment validation, structured JSON errors, UUID validation, global rate limiting,
redacted structured logging, and integration boundaries for Supabase, Mux, and a
future provider router.

## Configuration state

Supabase is partly configured in production. `SUPABASE_URL` and
`SUPABASE_PUBLISHABLE_KEY` are set as Worker secrets, so the Worker reaches project
`aybjcybeohgpqqoktlax` and Supabase Auth verification runs live. Verified behavior:
a missing token returns `401`, an invalid token returns `401` after Supabase rejects
it, and `/api/v1/catalog/titles` returns `200` from a real RLS-scoped query.

`SUPABASE_SERVICE_ROLE_KEY` is deliberately not set. It can only be supplied by the
project owner, and until it exists every administrator check fails closed with
`503 INTEGRATION_NOT_CONFIGURED` rather than granting access. Mux has no credentials
at all, so upload, playback, and webhook paths return `503` as well.

## Deployment

The Worker is intended to be deployed with Wrangler. Run from this directory:

```sh
npx wrangler deploy
```

Wrangler requires authentication. Use `npx wrangler login` (browser OAuth) — never
paste API tokens into source control or chat. Alternatively, this directory is
connected to the `kage-api` Worker through Workers Builds, so a push to the configured
production branch builds and deploys it. Workers Builds is included on the Workers
Free plan.

The `name` in `wrangler.toml` must match the Worker name in the dashboard exactly
(`kage-api`), or Git-connected builds fail.

### Durable Object migration

`wrangler.toml` declares a `RateLimiter` Durable Object class with migration tag `v1`
(`new_sqlite_classes`). The migration was applied by `wrangler deploy`. Do not remove
the migration block: deleting a class while objects exist is not a free, reversible
operation.

## Configuration

Plain (non-secret) variables, set in the dashboard under Settings → Variables, or in
`wrangler.toml` `[vars]` for non-sensitive values only:

| Variable | Default | Purpose |
| --- | --- | --- |
| `KAGE_ENVIRONMENT` | `production` | Environment label in logs and responses. |
| `KAGE_ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated exact origins allowed by CORS. |
| `KAGE_RATE_LIMIT_WINDOW_SECONDS` | `60` | Rate-limit window. |
| `KAGE_RATE_LIMIT_MAX_REQUESTS` | `60` | Requests allowed per window per client. |
| `KAGE_LOG_LEVEL` | `info` | `debug`, `info`, `warn`, or `error`. |

Secrets (never in the repo, never in `[vars]`). Set with
`npx wrangler secret put <NAME>` or the dashboard:

| Secret | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL. |
| `SUPABASE_PUBLISHABLE_KEY` | Publishable/anon key, safe for server use. |
| `SUPABASE_SERVICE_ROLE_KEY` | Trusted-server only. Bypasses RLS. Never sent to a browser. |
| `MUX_TOKEN_ID` | Mux API token ID. |
| `MUX_TOKEN_SECRET` | Mux API token secret. |
| `MUX_SIGNING_KEY_ID` | Mux signing key ID, for signed playback tokens. |
| `MUX_SIGNING_PRIVATE_KEY` | Mux signing private key (PEM). Never leaves the server. |
| `MUX_WEBHOOK_SECRET` | Mux webhook signing secret, for signature verification. |

`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` are set in production. The publishable
key is public by design and is safe in a client; the service-role key is not, and is
the one secret still required for administrator authorization. Administrator grants
live in tables revoked from `anon` and `authenticated`, verified live as `401 42501`
permission denied, so they are readable only with the service-role key.

Mux is treated as configured only when both a token pair and a signing key pair are
present. Webhook verification is reported separately, since it needs only the webhook
secret.

CORS defaults to localhost only. Set `KAGE_ALLOWED_ORIGINS` to the real web origins
(for example the Vercel deployment domain) before the frontend calls this API.

## Database migration

`supabase/migrations/20261226120000_kage_v1_video_pipeline.sql` adds `video_uploads`
and `mux_webhook_events`. Both have RLS enabled and are revoked from `anon` and
`authenticated`; only the service role touches them. Administrator upload creation and
webhook idempotency fail until this migration is applied to the Supabase project.

## Boundaries

- **Supabase** (`src/integrations/supabase.js`): user-scoped calls forward the
  caller's bearer token so Row Level Security applies. The service-role client is a
  separate, explicit call for trusted server workflows only. Both clients are created
  per request so no credential-bearing object outlives its request.
- **Auth** (`src/auth.js`): `requireUser` verifies a bearer token against Supabase;
  `requireStreamingAdmin` additionally requires an active grant in `public.admin_roles`
  covering the `streaming` or `episodes` area. Frontend-supplied roles are never
  trusted.
- **Mux** (`src/integrations/mux.js`): direct-upload creation, upload status reads, and
  signed playback token generation. Signed playback URLs are only produced when
  signing credentials exist; otherwise the endpoint reports that playback signing is
  unavailable rather than returning an unprotected URL.
- **Mux webhooks** (`src/integrations/mux-webhook.js`): HMAC verification over the raw
  body with a 300-second timestamp tolerance. Events update upload and processing
  state only. They never publish an episode: publishing stays a manual administrator
  decision, and an asset id with no matching upload record is recorded but never
  attached to an episode.
- **Video providers** (`src/integrations/video.js`): an empty, credential-free
  registry.
- **Provider router** (`src/integrations/provider-router.js`): returns
  `501 PROVIDER_ROUTER_NOT_CONFIGURED` until rights metadata, encoded renditions, and
  provider credentials exist.

Storing an object is not streaming. Playback also requires rights clearance per title,
territory, and use. Territory is only enforced when the caller supplies one and the
rights row lists territory codes; a rights row with an empty territory list imposes no
territory condition.

## Rate limiting note

Limiting is enforced by a single `RateLimiter` Durable Object, so the window is shared
across isolates and locations instead of being duplicated per isolate. Verified
behavior: a 70-request burst against one client returned exactly 60 successes and 10
`429`s with `Retry-After`. This is abuse friction, not a security control, and it has
known limits:

- Counters live in the object's memory and are persisted once per key per window. If
  the object is evicted mid-window, counts since the last persist are lost and the
  limit can be briefly looser.
- One object serializes every counted request, so it is a throughput ceiling as well as
  a correctness guarantee.
- Durable Object requests consume the same 100,000/day free allowance as Worker
  requests. On the Free plan, exceeding allowances fails operations rather than
  generating a bill.
- If the object call fails, the limiter fails open and `/api/v1/status` and the logs
  report a degraded limiter. Failing open is deliberate: a limiter outage must not take
  the API down.

Do not describe this as production-grade DDoS protection; Cloudflare's own edge
protections sit in front of it.
