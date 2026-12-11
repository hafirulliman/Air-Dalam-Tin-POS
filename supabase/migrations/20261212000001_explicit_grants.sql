-- Explicit table access for signed-in users.
--
-- Supabase normally grants this automatically, but projects created with
-- "Automatically expose new tables" switched off do not, and then the app
-- cannot read anything ("This account has no profile yet").
-- Row Level Security still decides which rows each user may see or change:
-- these grants only open the door, the policies are the lock.

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Accounts created before the tables existed have no profile: create them.
-- If there is no owner yet, the oldest account becomes the owner.
insert into public.profiles (id, email, full_name, role)
select
  u.id,
  coalesce(u.email, ''),
  split_part(coalesce(u.email, ''), '@', 1),
  case
    when not exists (select 1 from public.profiles where role = 'owner')
      and u.id = (select id from auth.users order by created_at limit 1)
    then 'owner'
    else 'cashier'
  end
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);
