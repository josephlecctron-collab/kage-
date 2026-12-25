# Supabase workflow

Project: `kage` (`aybjcybeohgpqqoktlax`), PostgreSQL 17, `us-east-2`.

## Applied migrations

- `20261224170421_kage_v1_platform_foundation.sql` — core KAGE platform schema and initial RLS policies.
- `20261224170440_kage_v1_security_hardening.sql` — closes client-side role escalation paths and locks rewards fulfillment to trusted server workflows.
- `20261224170748_kage_v1_social_permissions.sql` — ensures friendship requests start pending and only recipients can accept or decline.
- `20261224231728_kage_v1_rls_fixes.sql` — fixes recursive club and watch-party policies, stops authors undoing moderation, and makes download licences server-only.

These migrations are also recorded in the hosted project's `supabase_migrations.schema_migrations` history. Keep future schema changes as ordered SQL files in `supabase/migrations/` and apply them through a reviewed migration workflow.

## Security rules

- Every table in `public` has RLS enabled.
- Public catalog access is read-only and limited to published/cleared content.
- User-owned data is scoped to `auth.uid()`.
- Catalog, playback source, rights, admin, moderation, and reward mutations are server-side only.
- Never expose a Supabase service-role/secret key to browser code.
- Coin earnings and purchases must be validated and fulfilled server-side with idempotency keys.
- No direct-message schema exists.

## Video storage

PostgreSQL stores metadata and provider/object references only. Full video files belong in object storage and are delivered through an authorized streaming pipeline. A storage provider, transcoding pipeline, CDN, DRM integrations, and download clients still need to be selected/configured before video playback or offline downloads can go live.

## Authentication note

Profiles store unique usernames and optional profile email fields are intentionally not duplicated in the public profile table. Supabase Auth remains the password/session authority. Username-only login needs a server-side username-to-auth-identity adapter; never store password hashes in application tables or expose a lookup that reveals another user's email.
