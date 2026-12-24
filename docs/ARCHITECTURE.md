# KAGE — Technical Architecture

## Current infrastructure

- Supabase project: `kage`
- Project ref: `aybjcybeohgpqqoktlax`
- Region: `us-east-2` (US East / Ohio)
- Database: PostgreSQL 17.12, standard PostgreSQL engine
- Web framework: Next.js 16.5.3 / React 19.3.1
- Hosting: Vercel
- Source repository: `josephlecctron-collab/kage-`

## Application layers

### Web application

The Next.js App Router application lives in `src/app`. The initial KAGE landing/home shell establishes the dark cinematic design direction and responsive navigation. Feature routes and authenticated flows are built incrementally.

### Supabase

PostgreSQL stores identity profiles, catalog metadata, rights records, playback source references, watch progress, libraries, community, rewards, moderation, and admin audit data. Supabase Auth owns credentials and sessions. RLS is enabled on every public table. Generated TypeScript database types live in `src/types/database.ts`.

Use only the publishable key in browser code. Service-role/secret keys and provider credentials must remain server-side. Admin, catalog, rights, playback source, moderation, and reward fulfillment operations are trusted-server responsibilities.

### Video platform

PostgreSQL never stores full video files. Store media binaries in KAGE-controlled cloud object storage and deliver them through a CDN, with provider integrations available for encoding/storage overflow or specialized delivery. Add transcoding profiles for H.264, HEVC, and AV1; audio profiles for AAC/Opus and licensed surround formats; signed playback sessions; DRM; regional delivery; monitoring; failover; and per-title/per-territory license enforcement.

The same KAGE player must work across KAGE-hosted and approved third-party playback sources.

### Realtime experiences

Supabase Realtime can support presence, watch-party synchronization signals, and lightweight event chat. Official KAGE Live is a rights-cleared broadcast workflow. Watch Parties and official Live events remain separate experiences.

## Authentication model

The chosen product flow is username + password, optional email, and no social sign-in. Supabase Auth remains the credential store. Because username-only password login is not a standard email/password sign-in flow, implement a server-side username-to-auth-identity adapter that never exposes another user's email. Never store passwords in application tables. Profile creation and default preference/list/wallet provisioning must happen in a trusted signup workflow.

## Database and migrations

Applied migrations are in `supabase/migrations/`. All public tables have RLS enabled. User-owned data is scoped to `auth.uid()`; public reads are limited to published/cleared catalog data and profiles/events allowed by visibility/rights. Reward balances, coin ledger writes, cosmetic fulfillment, catalog publishing, licensing, moderation decisions, admin permissions, and playback sources are not client-writable.

## Planned implementation phases

1. Database foundation, generated types, and web application shell.
2. Username/password auth adapter, profile onboarding, account preferences, and default personal lists.
3. Catalog ingestion/review, rights workflows, title details, search, and seasonal schedule.
4. Licensed playback session service, encoding/storage/CDN/DRM, player, and watch progress.
5. Watchlists, reviews, community, friends, clubs, Watch Parties, and notifications.
6. Coins, achievements, cosmetics, abuse controls, moderation, admin dashboard, analytics, and official Live.
7. Offline download clients, licensing expiry, device sync, and production reliability.

## Operational boundaries

- Metadata is not streaming permission. Rights must be checked independently for each territory, title, episode, and use (stream/download/live).
- Video delivery requires a provider and pipeline configuration; a database record alone does not make a title playable.
- Download files live on each device; only download status and license metadata sync.
- Do not create private direct messaging.
- Do not expose service-role keys, raw playback manifests, or provider credentials in public client code.
