-- KAGE v1 video pipeline: Mux upload records and a verified webhook ledger.
--
-- Both tables are server-side only, matching the existing KAGE convention for
-- licensing, playback sources, and moderation: RLS is enabled and every grant to
-- `anon` and `authenticated` is revoked. Only the service role used by the kage-api
-- Worker can read or write them, and that key never reaches a browser.
--
-- Applying this migration is required before the administrator upload routes can
-- record anything. The Worker reports INTEGRATION_UNAVAILABLE if the tables are
-- missing rather than pretending an upload was tracked.

create table public.video_uploads (
  id uuid primary key default gen_random_uuid(),
  episode_id uuid references public.episodes(id) on delete set null,
  mux_upload_id text not null unique,
  mux_asset_id text,
  mux_playback_id text,
  status text not null default 'created'
    check (status in ('created','asset_created','ready','errored','cancelled','timed_out')),
  playback_policy text not null default 'signed'
    check (playback_policy in ('signed','public')),
  created_by uuid references auth.users(id) on delete set null,
  upload_url_expires_at timestamptz,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index video_uploads_episode_idx on public.video_uploads(episode_id);
create index video_uploads_asset_idx on public.video_uploads(mux_asset_id);
create unique index video_uploads_playback_uq
  on public.video_uploads(mux_playback_id)
  where mux_playback_id is not null;

create trigger video_uploads_set_updated_at
  before update on public.video_uploads
  for each row execute function app_private.set_updated_at();

-- Idempotency ledger. The unique constraint on mux_event_id is what makes a duplicate
-- webhook delivery a no-op instead of a second state transition.
create table public.mux_webhook_events (
  id uuid primary key default gen_random_uuid(),
  mux_event_id text not null unique,
  event_type text not null,
  payload jsonb not null,
  processed boolean not null default false,
  received_at timestamptz not null default now()
);

create index mux_webhook_events_type_idx
  on public.mux_webhook_events(event_type, received_at desc);

alter table public.video_uploads enable row level security;
alter table public.mux_webhook_events enable row level security;

revoke all on public.video_uploads from anon, authenticated;
revoke all on public.mux_webhook_events from anon, authenticated;
