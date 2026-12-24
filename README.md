# KAGE

**Watch. Discover. Connect.**

KAGE is an anime-first discovery, streaming, and community platform. The viewing experience is the primary product; community features support anime fans without turning the platform into a chat-server app.

## Product direction

- Japanese anime at the core, with donghua, Korean animation/webtoon adaptations, films, OVAs, ONAs, and specials.
- Cinematic homepage and visual discovery, seasonal schedule, title pages, and licensed episode playback.
- Adaptive streaming up to 4K where source, device, and rights allow.
- Viewer-controlled audio and subtitles, persistent player preferences, and offline downloads where licensed.
- Personal watchlists, progress, reviews, ratings, profiles, friends, clubs, Watch Parties, and official KAGE Live events.
- Free KAGE Coins earned through eligible platform activity and redeemed for digital cosmetics. Coins are not sold.
- Scoped administration, moderation, licensing workflows, and audit logs.

## Project status

**Foundation implemented.** The Supabase v1 database schema and security hardening are applied. The repository now contains the initial Next.js application shell, generated database types, migration files, and product/architecture documentation. Playback, account flows, catalog ingestion, and community features are built in subsequent phases; the current home screen uses empty states until authorized catalog data is loaded.

## Stack

- Next.js 16.5.3 / React 19.3.1 / TypeScript
- Supabase Auth and PostgreSQL 17 with Row Level Security
- Vercel hosting and deployment
- KAGE-controlled cloud object storage and CDN planned for media delivery, with authorized provider integrations supported

## Getting started

1. Install Node.js 22.
2. Copy `.env.example` to `.env.local`.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. Install dependencies with `npm install`.
5. Start the app with `npm run dev`.

GitHub Actions runs TypeScript checks and a production build for pushes to `main` and pull requests.

## Documentation

- [Product foundation](docs/PRODUCT_FOUNDATION.md)
- [Technical architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE_SCHEMA.md)
- [Supabase workflow](supabase/README.md)
- [Environment variables](.env.example)

## Content and rights

KAGE must only stream, preview, download, or broadcast content it owns, licenses, or is authorized to distribute. Metadata and artwork must follow provider terms. Metadata does not grant video rights. Full video files do not belong in PostgreSQL.

## Development principles

1. Keep secrets out of source control.
2. Enforce authorization in the backend and with RLS, not only in the UI.
3. Keep credentials, admin operations, rights checks, coin fulfillment, and playback authorization server-side.
4. Store video binaries in object storage, never in PostgreSQL.
5. Keep the player distraction-free and the community secondary to anime viewing.
6. Commit every schema change as an ordered SQL migration.
