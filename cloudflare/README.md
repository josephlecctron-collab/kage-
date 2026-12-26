# Cloudflare — KAGE

Cloudflare is KAGE's edge API and future object-storage/CDN layer. The account is on
**Workers Free only**: no payment method, no R2 subscription, no usage-billed
products. Do not enable paid features from this directory's tooling.

## Deployed resources

| Resource | Value |
| --- | --- |
| Worker | `kage-api` — `https://kage-api.josephlecctron.workers.dev` |
| Worker (verification only) | `kage-hello` — `https://kage-hello.josephlecctron.workers.dev` |
| Durable Object | `RateLimiter` (class in `kage-api`, migration tag `v1`, SQLite-backed) |
| Account ID | `325599a39704c2cb443d53f8c80be137` |
| Plan | Workers Free |
| R2 | Not enabled |

`kage-hello` is a deployment smoke test from initial setup. It is preserved as-is and
is not part of the KAGE API.

## Layout

- `kage-api/` — the KAGE API Worker (see its README for endpoints, configuration, and
  deployment).

## Boundaries that matter

- Supabase remains the system of record. Cloudflare Workers does not replace it, and
  D1 is not used for KAGE data.
- User-scoped Supabase access forwards the caller's bearer token so Row Level Security
  applies. Service-role keys are trusted-server only.
- Video storage is not configured. R2 is storage, not a transcoder; HLS/DASH renditions
  require an encoding pipeline, and playback requires rights clearance per title,
  territory, and use. Mux is wired as an external video provider instead, with signed
  playback and webhook verification, but no Mux credentials are set yet.
- Rate limiting is enforced globally by a Durable Object on the Free plan. It is abuse
  friction with documented limits, not DDoS protection.
- Supabase is connected: `SUPABASE_URL` and the publishable key are set as Worker
  secrets, and Auth verification runs live against project `aybjcybeohgpqqoktlax`. The
  service-role key is not set, so administrator checks fail closed with
  `503 INTEGRATION_NOT_CONFIGURED`. Mux has no credentials yet. See
  `kage-api/README.md` for secret names and the pending database migration.

## Deployments

`kage-api` is connected to `josephlecctron-collab/kage-` through Workers Builds
(Cloudflare's GitHub integration), scoped to that repository only. Builds run from
`cloudflare/kage-api` with deploy command `npx wrangler deploy`; there is no build
step. Workers Builds is included on the Workers Free plan.
