# kage-api — Cloudflare Worker

KAGE's API foundation on Cloudflare Workers (Free plan only).

## What this Worker provides

- `GET /health` — liveness for the Worker itself.
- `GET /api/v1/health` — same check under the versioned surface.
- `GET /api/v1` — index of available v1 endpoints.
- `GET /api/v1/status` — non-sensitive status: configured integrations, rate-limit
  strategy, API versions. Never returns secret values.

Foundation components: versioned routing, CORS allowlist, environment validation,
structured JSON errors, request validation, in-memory rate limiting, redacted
structured logging, and integration boundaries for Supabase, video providers, and a
future provider router.

## Deliberate non-goals

There is no authentication endpoint, no playback endpoint, and no catalog data.
Those require a real Supabase project configuration and licensed assets. Endpoints
that would need them return an explicit `501`/`503` with a machine-readable code
rather than synthetic success responses.

## Deployment

The Worker is intended to be deployed with Wrangler. Run from this directory:

```sh
npx wrangler deploy
```

Wrangler requires authentication. Use `npx wrangler login` (browser OAuth) — never
paste API tokens into source control or chat. Alternatively, connect this directory
to the `kage-api` Worker in the Cloudflare dashboard under Settings → Builds, so a
push to the configured branch builds and deploys it. Workers Builds is included on
the Workers Free plan.

The `name` in `wrangler.toml` must match the Worker name in the dashboard exactly
(`kage-api`), or Git-connected builds fail.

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

Nothing here is configured yet. Until `SUPABASE_URL` and
`SUPABASE_PUBLISHABLE_KEY` are set, Supabase-backed code paths return
`503 INTEGRATION_NOT_CONFIGURED` instead of failing silently.

CORS defaults to localhost only. Set `KAGE_ALLOWED_ORIGINS` to the real web origins
(for example the Vercel deployment domain) before the frontend calls this API.

## Boundaries

- **Supabase** (`src/integrations/supabase.js`): user-scoped calls forward the
  caller's bearer token so Row Level Security applies. The service-role client is a
  separate, explicit call for trusted server workflows only.
- **Video providers** (`src/integrations/video.js`): an empty, credential-free
  registry. No provider is configured; nothing claims playback works.
- **Provider router** (`src/integrations/provider-router.js`): resolves an asset to a
  provider. Returns `501 PROVIDER_ROUTER_NOT_CONFIGURED` until rights metadata,
  encoded renditions, and provider credentials exist.

Storing an object is not streaming. KAGE still needs an encoding pipeline (FFmpeg)
to produce HLS/DASH renditions, and rights clearance per title, territory, and use.

## Rate limiting note

The limiter is in-memory and therefore per isolate: it is free, needs no extra
product, and cannot bill, but limits are approximate across Cloudflare's edge and
reset when an isolate recycles. If strict global limiting is needed later, replace
the `RateLimiter` implementation with Durable Objects or KV — a product decision with
its own cost profile.
