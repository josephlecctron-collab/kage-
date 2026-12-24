-- Friendship requests can only be created as pending; only the recipient may accept or decline.
revoke update on public.friendships from authenticated;
grant update (status) on public.friendships to authenticated;
drop policy if exists friendships_insert_requester on public.friendships;
create policy friendships_insert_pending on public.friendships
for insert to authenticated
with check (requester_id = (select auth.uid()) and status = 'pending');
drop policy if exists friendships_update_participant on public.friendships;
create policy friendships_update_addressee on public.friendships
for update to authenticated
using (addressee_id = (select auth.uid()))
with check (addressee_id = (select auth.uid()));
