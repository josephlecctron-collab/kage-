# KAGE

**Watch. Discover. Connect.**

KAGE is an anime discovery, streaming, and community platform.

## Product direction

- Discover anime through search, genres, seasonal collections, rankings, and recommendations.
- Watch episodes and films through licensed content or authorized streaming providers.
- Keep a personal library with watchlists, favorites, progress, and history.
- Connect through profiles, reviews, ratings, comments, and community discussions.
- Provide administration and moderation tools for a safe, well-managed platform.

## Project status

**Foundation stage — product and UX planning.**

The repository is being prepared before application implementation. The UI/UX and detailed feature scope will be planned before the frontend is built.

## Planned stack

- Web application: to be finalized during product and UX planning.
- Backend and database: Supabase (PostgreSQL, Auth, Storage, and Row Level Security).
- Hosting and deployment: Vercel.
- Source control: GitHub.

## Documentation

- [Product foundation](docs/PRODUCT_FOUNDATION.md)
- [Technical architecture](docs/ARCHITECTURE.md)
- [Environment variables](.env.example)

## Content and rights

KAGE must only stream content it owns, licenses, or is authorized to distribute. Anime metadata and artwork must also follow the relevant provider terms and licensing requirements. Do not upload or redistribute copyrighted episodes without authorization.

## Development principles

1. Keep secrets out of source control.
2. Enforce authorization in the backend, not only in the UI.
3. Use Supabase Row Level Security for user-owned data.
4. Keep video delivery separate from the relational database.
5. Build accessible, responsive experiences.
6. Document schema changes and deploy them through versioned migrations.
