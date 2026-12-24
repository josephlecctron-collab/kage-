# KAGE database schema

The hosted KAGE PostgreSQL 17 project has the v1 foundation and security-hardening migrations applied. The generated client types live in `src/types/database.ts`.

## Domains and tables

| Domain | Tables |
|---|---|
| Identity and preferences | `profiles`, `profile_preferences` |
| Catalog and rights | `anime_titles`, `anime_seasons`, `episodes`, `media_assets`, `distribution_rights`, `playback_sources` |
| Playback history | `watch_progress`, `watch_history` |
| Personal library | `user_lists`, `user_list_items` |
| Ratings and reviews | `ratings`, `reviews`, `review_comments` |
| Social and community | `follows`, `friendships`, `user_blocks`, `community_posts`, `post_comments`, `post_reactions`, `clubs`, `club_members` |
| Notifications and requests | `notifications`, `notification_preferences`, `anime_requests` |
| Rewards | `achievement_definitions`, `user_achievements`, `coin_wallets`, `coin_transactions`, `cosmetics`, `user_cosmetics` |
| Viewing experiences | `user_downloads`, `watch_parties`, `watch_party_members`, `live_events`, `live_event_messages` |
| Trust and administration | `reports`, `moderation_actions`, `admin_roles`, `admin_permissions`, `admin_audit_log` |

## Key design rules

- The catalog supports Japanese anime, films, OVAs, ONAs, specials, donghua, and Korean/webtoon adaptations.
- A catalog record or metadata import does not grant streaming rights. Rights are recorded independently by territory, type, and time window.
- Playback sources record codec, resolution, audio/subtitle language, and DRM capabilities. They contain provider references—not video binaries.
- Viewer defaults persist audio language, subtitle language and style, theater/fullscreen preference, adaptive/manual quality, playback speed, autoplay, intro/outro skipping, volume normalization, and audio output/quality.
- Downloads are per-device records with license expiration metadata. Video files themselves remain on the device or authorized object storage.
- KAGE Coins are earned, not purchased. Wallet and transaction mutations are restricted to trusted server-side operations.
- Cosmetic ownership is fulfilled by trusted server-side operations; users can read their own inventory.
- Official KAGE Live events require a verified-rights flag. Watch parties are a separate synchronized friend/community feature.
- No direct-message tables are present.

## Access control

All public-schema tables have RLS enabled. Anonymous users can read only published catalog data, cleared assets, active public achievement/cosmetic definitions, public profiles, and rights-verified public Live events. Authenticated access is further scoped by ownership and visibility policies. Admin, licensing, playback-source, moderation-action, and rewards-write access remains server-side.

## Not yet provisioned

The schema is the data foundation, not the complete running product. Remaining work includes the username/password auth adapter, profile provisioning on signup, admin bootstrap, server-side coin/download/stream authorization, storage buckets and object-storage/CDN configuration, transcoding, DRM, live ingest, search/recommendation pipelines, and policy tests.
