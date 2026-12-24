# KAGE — Technical Architecture

## Current infrastructure

- Supabase project: KAGE
- Supabase project ref: aybjcybeohgpqqoktlax
- Supabase region: us-east-2 (US East / Ohio)
- Database: standard PostgreSQL
- Planned hosting: Vercel
- Source repository: josephlecctron-collab/kage-

## Proposed application layers

### Web application
Owns page rendering, navigation, responsive layouts, accessibility, and client-side interactions. The framework and UI system will be selected after UX planning.

### Supabase backend
- Authentication and user identity.
- PostgreSQL relational data.
- Row Level Security policies.
- Storage for appropriate user-generated assets.
- Server-side functions for privileged operations and integrations.

### External content services
Anime metadata, artwork, and playback should come from providers whose terms permit the intended use. Playback should use licensed or authorized streams. Do not store full video files in PostgreSQL.

### Deployment
Vercel will host the web application and connect to this GitHub repository after the application framework is selected.

## Planned domain model

The following are planning concepts, not applied database migrations:

- profiles
- anime_titles
- anime_seasons
- episodes
- watch_progress
- watch_history
- watchlists
- watchlist_items
- ratings
- reviews
- comments
- community_posts
- follows
- reports
- moderation_actions
- admin_roles

The final schema will be designed after the product flows and permissions are agreed.

## Security baseline

- Keep service-role keys and provider secrets server-side only.
- Enable Row Level Security on user-facing tables.
- Users may update only their own profile and personal library data.
- Validate and authorize all privileged operations on the server.
- Apply rate limits and abuse controls to public interactions.
- Keep moderation and administrative actions auditable.

## Migration policy

All database changes should be committed as ordered SQL migrations. Avoid untracked manual production schema changes. Review RLS policies alongside every table that contains user or private data.

## Environment setup

See the root .env.example file. Real credentials belong in local environment files and Vercel environment settings, never in Git.
