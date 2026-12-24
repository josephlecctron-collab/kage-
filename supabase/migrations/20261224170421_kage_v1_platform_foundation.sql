-- KAGE v1 foundation. PostgreSQL 17 / Supabase.
-- Video binaries are intentionally kept out of Postgres; store object/provider references only.
create schema if not exists app_private;

create or replace function app_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  display_name text,
  bio text not null default '',
  avatar_path text,
  banner_path text,
  website_url text,
  is_public boolean not null default true,
  activity_visibility text not null default 'public' check (activity_visibility in ('public','friends','private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length check (char_length(username) between 3 and 24),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_]+$')
);
create unique index profiles_username_lower_uq on public.profiles (lower(username));

create table public.profile_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  preferred_audio_language text,
  preferred_subtitle_language text,
  subtitle_enabled boolean not null default false,
  subtitle_style jsonb not null default '{"preset":"default","fontFamily":"system","fontSize":100,"color":"#ffffff","outline":true,"shadow":true,"backgroundOpacity":0.35,"position":"bottom"}'::jsonb,
  player_mode text not null default 'theater' check (player_mode in ('theater','fullscreen')),
  player_layout jsonb not null default '{"infoPanel":"collapsed","episodePanel":"collapsed","visibleControls":["play","timeline","volume","fullscreen"]}'::jsonb,
  playback_speed numeric(3,2) not null default 1.00 check (playback_speed between 0.25 and 4.00),
  preferred_quality text not null default 'auto' check (preferred_quality in ('auto','480p','720p','1080p','4k')),
  autoplay_next boolean not null default true,
  skip_intro boolean not null default false,
  skip_outro boolean not null default false,
  volume_normalization boolean not null default false,
  audio_output text not null default 'auto' check (audio_output in ('auto','stereo','surround')),
  audio_quality text not null default 'auto' check (audio_quality in ('auto','standard','high','lossless')),
  updated_at timestamptz not null default now()
);

create table public.anime_titles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  title_english text,
  title_native text,
  synopsis text,
  content_type text not null check (content_type in ('series','movie','ova','ona','special','donghua','webtoon_adaptation')),
  status text not null default 'draft' check (status in ('draft','published','archived')),
  release_status text check (release_status in ('upcoming','airing','completed','hiatus')),
  age_rating text,
  average_rating numeric(4,2),
  genres text[] not null default '{}',
  studios text[] not null default '{}',
  season_label text,
  release_year integer,
  poster_asset_id uuid,
  banner_asset_id uuid,
  trailer_url text,
  metadata_provider text,
  metadata_provider_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index anime_titles_status_type_idx on public.anime_titles(status, content_type);
create index anime_titles_genres_idx on public.anime_titles using gin(genres);

create table public.anime_seasons (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid not null references public.anime_titles(id) on delete cascade,
  season_number integer not null,
  title text,
  synopsis text,
  release_year integer,
  created_at timestamptz not null default now(),
  unique(anime_id, season_number)
);

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid references public.anime_titles(id) on delete cascade,
  episode_id uuid,
  asset_type text not null check (asset_type in ('poster','banner','thumbnail','trailer','preview','subtitle','other')),
  storage_provider text not null check (storage_provider in ('kage_storage','external_provider')),
  bucket_name text,
  object_path text,
  external_url text,
  locale text,
  attribution text,
  rights_status text not null default 'pending' check (rights_status in ('pending','cleared','restricted','rejected')),
  created_at timestamptz not null default now(),
  check ((storage_provider = 'kage_storage' and bucket_name is not null and object_path is not null) or (storage_provider = 'external_provider' and external_url is not null))
);

create table public.episodes (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid not null references public.anime_titles(id) on delete cascade,
  season_id uuid references public.anime_seasons(id) on delete set null,
  episode_number numeric(6,2) not null,
  title text not null,
  synopsis text,
  duration_seconds integer check (duration_seconds is null or duration_seconds > 0),
  thumbnail_asset_id uuid references public.media_assets(id) on delete set null,
  release_at timestamptz,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  intro_start_seconds integer,
  intro_end_seconds integer,
  outro_start_seconds integer,
  outro_end_seconds integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(anime_id, season_id, episode_number)
);

alter table public.media_assets add constraint media_assets_episode_fk foreign key (episode_id) references public.episodes(id) on delete cascade;

create table public.distribution_rights (
  id uuid primary key default gen_random_uuid(),
  anime_id uuid not null references public.anime_titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  territory_codes text[] not null default '{}',
  platform text not null default 'kage',
  rights_type text not null check (rights_type in ('streaming','download','live','metadata','artwork')),
  starts_at timestamptz,
  ends_at timestamptz,
  status text not null default 'pending' check (status in ('pending','active','expired','revoked')),
  contract_reference text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.playback_sources (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid not null references public.episodes(id) on delete cascade,
  provider text not null,
  source_reference text not null,
  manifest_path text,
  codec text,
  audio_formats text[] not null default '{}',
  available_resolutions text[] not null default '{}',
  audio_languages text[] not null default '{}',
  subtitle_languages text[] not null default '{}',
  drm_systems text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','ready','disabled')),
  created_at timestamptz not null default now()
);

create table public.watch_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  episode_id uuid not null references public.episodes(id) on delete cascade,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  duration_seconds integer check (duration_seconds is null or duration_seconds > 0),
  completed boolean not null default false,
  last_watched_at timestamptz not null default now(),
  primary key(user_id, episode_id)
);

create table public.watch_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  episode_id uuid not null references public.episodes(id) on delete cascade,
  started_at timestamptz not null default now(),
  watched_seconds integer not null default 0 check (watched_seconds >= 0),
  device_type text,
  created_at timestamptz not null default now()
);
create index watch_history_user_date_idx on public.watch_history(user_id, started_at desc);

create table public.user_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  visibility text not null default 'private' check (visibility in ('public','friends','private')),
  cover_asset_path text,
  is_system boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index user_lists_system_name_uq on public.user_lists(user_id, name) where is_system;

create table public.user_list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.user_lists(id) on delete cascade,
  anime_id uuid not null references public.anime_titles(id) on delete cascade,
  sort_order integer not null default 0,
  added_at timestamptz not null default now(),
  unique(list_id, anime_id)
);

create table public.ratings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  anime_id uuid not null references public.anime_titles(id) on delete cascade,
  score smallint check (score between 1 and 10),
  reaction text check (reaction in ('like','dislike')),
  updated_at timestamptz not null default now(),
  primary key(user_id, anime_id),
  check (score is not null or reaction is not null)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  anime_id uuid not null references public.anime_titles(id) on delete cascade,
  title text,
  body text not null,
  contains_spoilers boolean not null default false,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, anime_id)
);

create table public.review_comments (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.review_comments(id) on delete cascade,
  body text not null,
  contains_spoilers boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(follower_id, followed_id),
  check (follower_id <> followed_id)
);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  addressee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (requester_id <> addressee_id),
  unique(requester_id, addressee_id)
);

create table public.user_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '',
  media_paths text[] not null default '{}',
  post_type text not null default 'text' check (post_type in ('text','image','poll','activity','achievement','list_share')),
  visibility text not null default 'public' check (visibility in ('public','friends','private')),
  anime_id uuid references public.anime_titles(id) on delete set null,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.post_comments(id) on delete cascade,
  body text not null,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.post_reactions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.community_posts(id) on delete cascade,
  reaction text not null default 'like' check (reaction in ('like','love','laugh','fire','wow')),
  created_at timestamptz not null default now(),
  primary key(user_id, post_id)
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  slug text not null unique,
  description text,
  banner_path text,
  visibility text not null default 'public' check (visibility in ('public','private','approval_required')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.club_members (
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','administrator','moderator','member')),
  status text not null default 'active' check (status in ('pending','active','removed')),
  joined_at timestamptz not null default now(),
  primary key(club_id, user_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('new_episode','release_reminder','friend_activity','community','recommendation','security','mention','download_expiry','request_update')),
  title text not null,
  body text,
  target_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_unread_idx on public.notifications(user_id, created_at desc) where read_at is null;

create table public.notification_preferences (
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null,
  in_app boolean not null default true,
  push boolean not null default false,
  email boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key(user_id, category)
);

create table public.anime_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  requested_title text not null,
  alternate_title text,
  details text,
  reason text,
  status text not null default 'submitted' check (status in ('submitted','under_review','rights_check','approved','declined','added')),
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.achievement_definitions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null,
  icon_path text,
  coin_reward integer not null default 0 check (coin_reward >= 0),
  is_active boolean not null default true
);

create table public.user_achievements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  achievement_id uuid not null references public.achievement_definitions(id) on delete cascade,
  earned_at timestamptz not null default now(),
  is_displayed boolean not null default false,
  primary key(user_id, achievement_id)
);

create table public.coin_wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  balance bigint not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.coin_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  amount bigint not null check (amount <> 0),
  reason text not null check (reason in ('watch_time','episode_complete','streak','achievement','community_activity','event','cosmetic_purchase','admin_adjustment')),
  reference_id uuid,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique(user_id, idempotency_key)
);

create table public.cosmetics (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  cosmetic_type text not null check (cosmetic_type in ('profile_frame','banner','theme','animated_avatar','badge','username_effect','player_theme','collectible')),
  asset_path text,
  coin_price bigint not null check (coin_price >= 0),
  is_limited boolean not null default false,
  available_from timestamptz,
  available_until timestamptz,
  is_active boolean not null default true
);

create table public.user_cosmetics (
  user_id uuid not null references public.profiles(id) on delete cascade,
  cosmetic_id uuid not null references public.cosmetics(id) on delete cascade,
  acquired_at timestamptz not null default now(),
  equipped boolean not null default false,
  primary key(user_id, cosmetic_id)
);

create table public.user_downloads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete cascade,
  anime_id uuid references public.anime_titles(id) on delete cascade,
  device_id text not null,
  quality text not null check (quality in ('auto','480p','720p','1080p','4k')),
  status text not null default 'queued' check (status in ('queued','downloading','paused','complete','expired','failed','deleted')),
  estimated_bytes bigint,
  license_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (episode_id is not null or anime_id is not null)
);

create table public.watch_parties (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles(id) on delete cascade,
  anime_id uuid not null references public.anime_titles(id) on delete cascade,
  episode_id uuid references public.episodes(id) on delete set null,
  title text,
  visibility text not null default 'friends' check (visibility in ('public','friends','invite_only')),
  status text not null default 'scheduled' check (status in ('scheduled','live','ended','cancelled')),
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.watch_party_members (
  party_id uuid not null references public.watch_parties(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'viewer' check (role in ('host','co_host','viewer')),
  joined_at timestamptz not null default now(),
  primary key(party_id, user_id)
);

create table public.live_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  anime_id uuid references public.anime_titles(id) on delete set null,
  event_type text not null default 'premiere' check (event_type in ('premiere','special_screening','announcement','partner_event')),
  host_name text not null,
  status text not null default 'draft' check (status in ('draft','scheduled','live','ended','cancelled')),
  starts_at timestamptz,
  ends_at timestamptz,
  rights_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.live_event_messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.live_events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user','post','comment','review','club','message')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open','reviewing','actioned','dismissed')),
  created_at timestamptz not null default now()
);

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references public.profiles(id) on delete set null,
  target_type text not null,
  target_id uuid,
  action text not null check (action in ('warning','content_removed','temporary_suspension','permanent_ban','report_dismissed','appeal_accepted','appeal_rejected')),
  reason text not null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_name text not null,
  is_owner boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(user_id)
);

create table public.admin_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id uuid not null references public.admin_roles(id) on delete cascade,
  area text not null check (area in ('anime_catalog','episodes','users','moderation','community','rewards','analytics','notifications','settings','streaming','live_events')),
  can_view boolean not null default false,
  can_edit boolean not null default false,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique(role_id, area),
  check (not can_edit or can_view)
);

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

-- Updated-at triggers.
do $$
declare t text;
begin
  foreach t in array array['profiles','anime_titles','episodes','user_lists','ratings','reviews','review_comments','friendships','community_posts','post_comments','clubs','anime_requests','user_downloads','watch_party_members'] loop
    execute format('create trigger %I before update on public.%I for each row execute function app_private.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;

-- RLS on every public table. Client roles receive only deliberate grants below.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','profile_preferences','anime_titles','anime_seasons','media_assets','episodes','distribution_rights','playback_sources',
    'watch_progress','watch_history','user_lists','user_list_items','ratings','reviews','review_comments','follows','friendships','user_blocks',
    'community_posts','post_comments','post_reactions','clubs','club_members','notifications','notification_preferences','anime_requests',
    'achievement_definitions','user_achievements','coin_wallets','coin_transactions','cosmetics','user_cosmetics','user_downloads',
    'watch_parties','watch_party_members','live_events','live_event_messages','reports','moderation_actions','admin_roles','admin_permissions','admin_audit_log'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Public catalog reads. All catalog writes remain server/admin-only.
grant select on public.anime_titles, public.anime_seasons, public.episodes, public.media_assets, public.achievement_definitions, public.cosmetics, public.live_events to anon, authenticated;
create policy anime_titles_published_read on public.anime_titles for select to anon, authenticated using (status = 'published');
create policy anime_seasons_published_read on public.anime_seasons for select to anon, authenticated using (exists (select 1 from public.anime_titles a where a.id = anime_id and a.status = 'published'));
create policy episodes_published_read on public.episodes for select to anon, authenticated using (status = 'published' and exists (select 1 from public.anime_titles a where a.id = anime_id and a.status = 'published'));
create policy media_assets_cleared_read on public.media_assets for select to anon, authenticated using (rights_status = 'cleared');
create policy achievements_active_read on public.achievement_definitions for select to anon, authenticated using (is_active);
create policy cosmetics_active_read on public.cosmetics for select to anon, authenticated using (is_active);
create policy live_events_public_read on public.live_events for select to anon, authenticated using (status in ('scheduled','live','ended') and rights_verified);

-- Profiles: public by default, with owner access to private profiles.
grant select on public.profiles to anon, authenticated;
grant insert, update, delete on public.profiles to authenticated;
create policy profiles_visible_read on public.profiles for select to anon, authenticated using (is_public or id = (select auth.uid()));
create policy profiles_owner_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_owner_update on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_owner_delete on public.profiles for delete to authenticated using (id = (select auth.uid()));

-- User-owned preferences and viewing data.
grant select, insert, update, delete on public.profile_preferences, public.watch_progress, public.watch_history, public.user_lists, public.user_list_items, public.ratings, public.reviews, public.review_comments, public.notifications, public.notification_preferences, public.anime_requests, public.user_achievements, public.coin_wallets, public.coin_transactions, public.user_cosmetics, public.user_downloads to authenticated;
create policy preferences_owner_all on public.profile_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy progress_owner_all on public.watch_progress for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy history_owner_all on public.watch_history for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy lists_read_visible on public.user_lists for select to authenticated using (visibility = 'public' or user_id = (select auth.uid()));
create policy lists_owner_insert on public.user_lists for insert to authenticated with check (user_id = (select auth.uid()));
create policy lists_owner_update on public.user_lists for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy lists_owner_delete on public.user_lists for delete to authenticated using (user_id = (select auth.uid()));
create policy list_items_read_visible on public.user_list_items for select to authenticated using (exists(select 1 from public.user_lists l where l.id = list_id and (l.visibility = 'public' or l.user_id = (select auth.uid()))));
create policy list_items_owner_insert on public.user_list_items for insert to authenticated with check (exists(select 1 from public.user_lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy list_items_owner_update on public.user_list_items for update to authenticated using (exists(select 1 from public.user_lists l where l.id = list_id and l.user_id = (select auth.uid()))) with check (exists(select 1 from public.user_lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy list_items_owner_delete on public.user_list_items for delete to authenticated using (exists(select 1 from public.user_lists l where l.id = list_id and l.user_id = (select auth.uid())));
create policy ratings_read_all on public.ratings for select to authenticated using (true);
create policy ratings_owner_insert on public.ratings for insert to authenticated with check (user_id = (select auth.uid()));
create policy ratings_owner_update on public.ratings for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy ratings_owner_delete on public.ratings for delete to authenticated using (user_id = (select auth.uid()));
create policy reviews_read_visible on public.reviews for select to authenticated using (is_visible or user_id = (select auth.uid()));
create policy reviews_owner_insert on public.reviews for insert to authenticated with check (user_id = (select auth.uid()));
create policy reviews_owner_update on public.reviews for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reviews_owner_delete on public.reviews for delete to authenticated using (user_id = (select auth.uid()));
create policy review_comments_read on public.review_comments for select to authenticated using (exists(select 1 from public.reviews r where r.id = review_id and (r.is_visible or r.user_id = (select auth.uid()))));
create policy review_comments_owner_insert on public.review_comments for insert to authenticated with check (user_id = (select auth.uid()));
create policy review_comments_owner_update on public.review_comments for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy review_comments_owner_delete on public.review_comments for delete to authenticated using (user_id = (select auth.uid()));
create policy notifications_owner_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_owner_update on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notification_preferences_owner_all on public.notification_preferences for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy requests_owner_read on public.anime_requests for select to authenticated using (user_id = (select auth.uid()));
create policy requests_owner_insert on public.anime_requests for insert to authenticated with check (user_id = (select auth.uid()));
create policy achievements_user_read on public.user_achievements for select to authenticated using (user_id = (select auth.uid()) or is_displayed);
create policy achievements_display_update on public.user_achievements for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy wallet_owner_read on public.coin_wallets for select to authenticated using (user_id = (select auth.uid()));
create policy transactions_owner_read on public.coin_transactions for select to authenticated using (user_id = (select auth.uid()));
create policy cosmetics_user_read on public.user_cosmetics for select to authenticated using (user_id = (select auth.uid()));
create policy downloads_owner_all on public.user_downloads for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Social graph and community. No direct messaging tables or endpoints are created.
grant select, insert, delete on public.follows, public.user_blocks to authenticated;
grant select, insert, update, delete on public.friendships, public.community_posts, public.post_comments, public.post_reactions, public.clubs, public.club_members to authenticated;
create policy follows_read on public.follows for select to authenticated using (true);
create policy follows_insert_self on public.follows for insert to authenticated with check (follower_id = (select auth.uid()));
create policy follows_delete_self on public.follows for delete to authenticated using (follower_id = (select auth.uid()));
create policy blocks_read_self on public.user_blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy blocks_insert_self on public.user_blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy blocks_delete_self on public.user_blocks for delete to authenticated using (blocker_id = (select auth.uid()));
create policy friendships_read_participant on public.friendships for select to authenticated using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));
create policy friendships_insert_requester on public.friendships for insert to authenticated with check (requester_id = (select auth.uid()));
create policy friendships_update_participant on public.friendships for update to authenticated using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid())) with check (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));
create policy friendships_delete_participant on public.friendships for delete to authenticated using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));
create policy posts_read_public_or_owner on public.community_posts for select to authenticated using ((visibility = 'public' and not is_hidden) or user_id = (select auth.uid()));
create policy posts_insert_self on public.community_posts for insert to authenticated with check (user_id = (select auth.uid()));
create policy posts_update_self on public.community_posts for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy posts_delete_self on public.community_posts for delete to authenticated using (user_id = (select auth.uid()));
create policy post_comments_read on public.post_comments for select to authenticated using (not is_hidden or user_id = (select auth.uid()));
create policy post_comments_insert_self on public.post_comments for insert to authenticated with check (user_id = (select auth.uid()));
create policy post_comments_update_self on public.post_comments for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy post_comments_delete_self on public.post_comments for delete to authenticated using (user_id = (select auth.uid()));
create policy reactions_read on public.post_reactions for select to authenticated using (true);
create policy reactions_insert_self on public.post_reactions for insert to authenticated with check (user_id = (select auth.uid()));
create policy reactions_update_self on public.post_reactions for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy reactions_delete_self on public.post_reactions for delete to authenticated using (user_id = (select auth.uid()));
create policy clubs_read_public on public.clubs for select to authenticated using (visibility = 'public' or owner_id = (select auth.uid()) or exists(select 1 from public.club_members m where m.club_id = id and m.user_id = (select auth.uid()) and m.status = 'active'));
create policy clubs_insert_owner on public.clubs for insert to authenticated with check (owner_id = (select auth.uid()));
create policy clubs_update_owner on public.clubs for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy clubs_delete_owner on public.clubs for delete to authenticated using (owner_id = (select auth.uid()));
create policy club_members_read_member on public.club_members for select to authenticated using (user_id = (select auth.uid()) or exists(select 1 from public.club_members mine where mine.club_id = club_id and mine.user_id = (select auth.uid()) and mine.status = 'active'));
create policy club_members_insert_self on public.club_members for insert to authenticated with check (user_id = (select auth.uid()));
create policy club_members_update_self on public.club_members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy club_members_delete_self on public.club_members for delete to authenticated using (user_id = (select auth.uid()));

-- Watch parties and official KAGE Live events.
grant select, insert, update, delete on public.watch_parties, public.watch_party_members to authenticated;
grant select, insert on public.live_event_messages to authenticated;
create policy parties_read on public.watch_parties for select to authenticated using (visibility = 'public' or host_id = (select auth.uid()) or exists(select 1 from public.watch_party_members m where m.party_id = id and m.user_id = (select auth.uid())));
create policy parties_insert_host on public.watch_parties for insert to authenticated with check (host_id = (select auth.uid()));
create policy parties_update_host on public.watch_parties for update to authenticated using (host_id = (select auth.uid())) with check (host_id = (select auth.uid()));
create policy parties_delete_host on public.watch_parties for delete to authenticated using (host_id = (select auth.uid()));
create policy party_members_read on public.watch_party_members for select to authenticated using (user_id = (select auth.uid()) or exists(select 1 from public.watch_parties p where p.id = party_id and p.host_id = (select auth.uid())));
create policy party_members_insert_self on public.watch_party_members for insert to authenticated with check (user_id = (select auth.uid()));
create policy party_members_delete_self on public.watch_party_members for delete to authenticated using (user_id = (select auth.uid()));
create policy live_messages_read on public.live_event_messages for select to authenticated using (exists(select 1 from public.live_events e where e.id = event_id and e.status in ('scheduled','live','ended') and e.rights_verified));
create policy live_messages_insert_self on public.live_event_messages for insert to authenticated with check (user_id = (select auth.uid()) and exists(select 1 from public.live_events e where e.id = event_id and e.status = 'live' and e.rights_verified));

-- Reports are user-submittable; staff review and administrative writes are service-side only.
grant insert, select on public.reports to authenticated;
create policy reports_insert_self on public.reports for insert to authenticated with check (reporter_id = (select auth.uid()));
create policy reports_read_self on public.reports for select to authenticated using (reporter_id = (select auth.uid()));

-- Admin/security ledgers, licensing records, playback sources, moderation decisions, wallet mutations,
-- catalog writes, and coin/cosmetic fulfillment are server-side only (service_role bypasses RLS).
revoke all on schema app_private from public, anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
-- Re-grant only the exact client operations declared above after the blanket revoke.
grant select on public.anime_titles, public.anime_seasons, public.episodes, public.media_assets, public.achievement_definitions, public.cosmetics, public.live_events, public.profiles to anon, authenticated;
grant insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.profile_preferences, public.watch_progress, public.watch_history, public.user_lists, public.user_list_items, public.ratings, public.reviews, public.review_comments, public.notifications, public.notification_preferences, public.anime_requests, public.user_achievements, public.coin_wallets, public.coin_transactions, public.user_cosmetics, public.user_downloads, public.friendships, public.community_posts, public.post_comments, public.post_reactions, public.clubs, public.club_members, public.watch_parties, public.watch_party_members to authenticated;
grant select, insert, delete on public.follows, public.user_blocks to authenticated;
grant select, insert on public.live_event_messages, public.reports to authenticated;
