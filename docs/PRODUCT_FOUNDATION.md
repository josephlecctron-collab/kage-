# KAGE — Product Foundation

## Vision

KAGE is an anime-first streaming and discovery platform. Streaming and the viewing experience are the primary product; social features support the experience without turning KAGE into a chat-server app.

**Brand line:** Watch. Discover. Connect.

## Catalog

Japanese anime is the core, with Chinese animation/donghua, Korean animation and webtoon adaptations, anime films, OVAs, ONAs, and specials. Catalog metadata and artwork are sourced only under permitted provider terms. Streaming, downloads, previews, and Live broadcasts require explicit distribution rights.

## Main navigation

Desktop: Home, Discover, Schedule, Live, Community. Search, notifications, My List, and profile are available as compact actions.

Mobile: Home, Discover, Search, My List, Community in a compact bottom navigation.

## Home and discovery

The homepage combines a cinematic featured title area with curated browsing: Continue Watching, Trending, Recently Updated, Recommended, Seasonal Anime, and a small community activity preview. Continue Watching is hidden when there is no viewing history.

Discover uses a visual, Netflix-inspired browsing layout with large posters, horizontal collections, genres, trending, new releases, hidden gems, and recommendations. Search combines instant poster suggestions with a dedicated results page and filters for series, movies, characters, studios, and genres.

Anime detail pages use cinematic artwork, synopsis, genres, rating, release status, studio/creator details, available audio/subtitle languages, trailer, Play and My List actions, season selection, episode cards, and related titles. Episodes live directly on the title page.

## Playback

- Start in Theater Mode; provide one-click Fullscreen Mode.
- Keep playback controls adaptive and minimal by default; advanced settings live in a clean menu.
- Support adaptive bitrate through 4K where source, device, and rights permit, with manual 480p/720p/1080p/4K choices when available.
- Viewer-selected audio and subtitle languages; never assume subtitles are preferred. Save personal defaults.
- Subtitle quick presets plus advanced font, size, color, outline, shadow, background opacity, and position controls.
- Audio language selection by default; advanced volume normalization, stereo/surround output, and available audio-quality controls.
- Persist playback speed, quality, autoplay, skip intro/outro, subtitle appearance, audio preferences, and player layout.
- Keyboard shortcuts and remembered playback position.
- Playback layout is responsive: desktop can expose collapsible side panels, tablet uses collapsible panels, and mobile prioritizes fullscreen video with an episode drawer.
- Use only licensed/authorized streams and previews.

## Offline viewing and video platform

Support offline downloads on supported mobile, desktop, and tablet platforms, subject to platform capabilities and distribution rights. Download quality can be automatic based on storage or manually selected. Show estimated size, remaining storage, progress, pause/resume/cancel/delete, and a dedicated Downloads view. Downloads have a default seven-day validity window unless a title's license requires earlier expiry; warn users before expiry. Sync download records across devices, but each device stores its own media file.

KAGE controls the player, catalog, account access, and playback experience. Start with KAGE-controlled cloud object storage and delivery, while supporting specialized third-party storage/encoding/CDN providers as supplements. Expand into KAGE-owned physical infrastructure as scale justifies. Use adaptive encoding ladders and support H.264, HEVC, and AV1 where devices support them; audio support includes AAC/Opus and licensed surround formats. Plan for global CDN routing, DRM (Widevine/FairPlay/PlayReady where supported and licensed), signed playback access, device limits, monitoring, failover, and streaming analytics.

## Social and community

Profiles are public by default with section-level privacy controls. Users can follow, friend, block, and report; share posts, reviews, lists, activity, and achievements; join clubs; mention users; and take part in synchronized Watch Parties. There are no private direct messages. Community stays secondary to watching anime.

Official KAGE Live is a cinematic premiere and special-event experience for KAGE administrators and approved rights-cleared partners, with countdowns, audience reactions, and simple event chat—not a Discord-like server structure.

## KAGE Shop and rewards

KAGE operates its own digital-cosmetics shop. Users earn free KAGE Coins through eligible watch time, completed episodes, streaks, achievements, and approved community/event activity. Coins cannot be bought with real money. Cosmetics include profile frames, banners, themes, animated avatars, badges, username effects, player themes, and collectibles. Server-side anti-abuse checks validate rewards; users can inspect earning/spending history.

## Account and safety

Registration uses username and password, with optional email for recovery/security; no social sign-in. Supabase Auth remains the credential/session authority. Username-only sign-in requires a secure server-side identity adapter. Optional 2FA, session/device management, login history, sign-out-all, password changes, and account deletion are planned.

Moderation includes reporting, blocking, automated spam/content checks, human moderator review, warnings, suspensions, bans, appeals, scoped moderator permissions, and audit logs.

## Admin

The owner retains ultimate authority. The owner and authorized administrators can appoint admins with granular area permissions and time-limited access. Admin areas include overview/analytics, catalog, episodes, rights, requests, users, moderation, community, rewards, notifications, streaming, Live, and settings. Sensitive actions require owner approval and all admin actions are audited.

## Onboarding

Optional and skippable: welcome, favorite genres/anime, audio/subtitle preferences, optional profile customization, then explore. Preferences can be changed later.

## Delivery principle

Build in safe, independently testable phases. The database foundation is in place; production playback, auth adapter, video pipeline, mobile download clients, and operational integrations require dedicated implementation and verification.
