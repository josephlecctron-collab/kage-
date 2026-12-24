-- Tighten user-controlled role/economy surfaces after initial schema review.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- Achievement earning and coin/cosmetic fulfillment must be trusted server operations.
revoke insert, update, delete on public.user_achievements, public.coin_wallets, public.coin_transactions, public.user_cosmetics from authenticated;
grant select on public.user_achievements, public.coin_wallets, public.coin_transactions, public.user_cosmetics to authenticated;
revoke update on public.user_achievements from authenticated;
grant update (is_displayed) on public.user_achievements to authenticated;

-- Club roles and watch-party roles are assigned by trusted server workflows, never self-selected.
revoke update on public.club_members from authenticated;
drop policy if exists club_members_insert_self on public.club_members;
create policy club_members_insert_as_member on public.club_members
for insert to authenticated
with check (user_id = (select auth.uid()) and role = 'member' and status = 'pending');

drop policy if exists party_members_insert_self on public.watch_party_members;
create policy party_members_insert_as_viewer on public.watch_party_members
for insert to authenticated
with check (user_id = (select auth.uid()) and role = 'viewer');

drop policy if exists parties_insert_host on public.watch_parties;
create policy parties_insert_host_scheduled on public.watch_parties
for insert to authenticated
with check (host_id = (select auth.uid()) and status = 'scheduled');

-- A user can request and leave a club; a trusted workflow approves requests and assigns roles.
