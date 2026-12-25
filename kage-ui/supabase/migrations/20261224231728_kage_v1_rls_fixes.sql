-- Fix recursive and leaky policies; restrict client-writable columns.
create function app_private.is_club_member(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.club_members m
    where m.club_id = c and m.user_id = (select auth.uid()) and m.status = 'active') $$;
create function app_private.is_party_member(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.watch_party_members m
    where m.party_id = p and m.user_id = (select auth.uid())) $$;
create function app_private.is_party_host(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.watch_parties w
    where w.id = p and w.host_id = (select auth.uid())) $$;
revoke all on function app_private.is_club_member(uuid), app_private.is_party_member(uuid), app_private.is_party_host(uuid) from public;
grant usage on schema app_private to authenticated;
grant execute on function app_private.is_club_member(uuid), app_private.is_party_member(uuid), app_private.is_party_host(uuid) to authenticated;

drop policy club_members_read_member on public.club_members;
create policy club_members_read_member on public.club_members for select to authenticated
  using (user_id = (select auth.uid()) or app_private.is_club_member(club_id));
drop policy clubs_read_public on public.clubs;
create policy clubs_read_public on public.clubs for select to authenticated
  using (visibility = 'public' or owner_id = (select auth.uid()) or app_private.is_club_member(id));
drop policy parties_read on public.watch_parties;
create policy parties_read on public.watch_parties for select to authenticated
  using (visibility = 'public' or host_id = (select auth.uid()) or app_private.is_party_member(id));
drop policy party_members_read on public.watch_party_members;
create policy party_members_read on public.watch_party_members for select to authenticated
  using (user_id = (select auth.uid()) or app_private.is_party_host(party_id));
-- Joining is limited to public parties until invitations exist.
drop policy party_members_insert_as_viewer on public.watch_party_members;
create policy party_members_insert_as_viewer on public.watch_party_members for insert to authenticated
  with check (user_id = (select auth.uid()) and role = 'viewer'
    and exists(select 1 from public.watch_parties w where w.id = party_id and w.visibility = 'public'));

-- Authors must not be able to undo moderation.
revoke update on public.reviews, public.community_posts, public.post_comments, public.notifications from authenticated;
grant update (title, body, contains_spoilers) on public.reviews to authenticated;
grant update (body, visibility, media_paths, anime_id) on public.community_posts to authenticated;
grant update (body) on public.post_comments to authenticated;
grant update (read_at) on public.notifications to authenticated;

drop policy requests_owner_insert on public.anime_requests;
create policy requests_owner_insert on public.anime_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'submitted' and admin_note is null);

drop policy post_comments_read on public.post_comments;
create policy post_comments_read on public.post_comments for select to authenticated
  using (user_id = (select auth.uid()) or (not is_hidden and exists(select 1 from public.community_posts p where p.id = post_id)));
drop policy reactions_read on public.post_reactions;
create policy reactions_read on public.post_reactions for select to authenticated
  using (exists(select 1 from public.community_posts p where p.id = post_id));

-- Download licences and account deletion are server-only.
revoke insert, update on public.user_downloads from authenticated;
revoke delete on public.profiles from authenticated;
