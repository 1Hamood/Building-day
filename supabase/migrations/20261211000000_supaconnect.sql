create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  event_slug text not null default 'hack-night-sf',
  full_name text not null check (char_length(full_name) between 1 and 80),
  building_description text not null check (char_length(building_description) between 1 and 500),
  skills text[] not null default '{}',
  looking_for text[] not null default '{}',
  contact_handle text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  unique (requester_id, receiver_id),
  check (requester_id <> receiver_id)
);

create table if not exists public.public_profiles (
  id uuid primary key references public.profiles(id) on delete cascade,
  event_slug text not null,
  full_name text not null,
  building_description text not null,
  skills text[] not null default '{}',
  looking_for text[] not null default '{}',
  created_at timestamptz not null default now()
);

create or replace function public.sync_public_profile()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.public_profiles where id = old.id;
    return old;
  end if;
  insert into public.public_profiles (id, event_slug, full_name, building_description, skills, looking_for, created_at)
  values (new.id, new.event_slug, new.full_name, new.building_description, new.skills, new.looking_for, new.created_at)
  on conflict (id) do update set event_slug = excluded.event_slug, full_name = excluded.full_name,
    building_description = excluded.building_description, skills = excluded.skills,
    looking_for = excluded.looking_for, created_at = excluded.created_at;
  return new;
end;
$$;

drop trigger if exists profiles_public_sync on public.profiles;
create trigger profiles_public_sync after insert or update or delete on public.profiles
for each row execute function public.sync_public_profile();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end; $$;
drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

alter table public.profiles enable row level security;
alter table public.public_profiles enable row level security;
alter table public.connections enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert to authenticated with check (id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists public_profiles_read on public.public_profiles;
create policy public_profiles_read on public.public_profiles for select to authenticated using (true);

drop policy if exists connections_read_involved on public.connections;
create policy connections_read_involved on public.connections for select to authenticated using (requester_id = auth.uid() or receiver_id = auth.uid());
drop policy if exists connections_create_as_requester on public.connections;
create policy connections_create_as_requester on public.connections for insert to authenticated with check (requester_id = auth.uid());
drop policy if exists connections_respond_as_receiver on public.connections;
create policy connections_respond_as_receiver on public.connections for update to authenticated using (receiver_id = auth.uid()) with check (receiver_id = auth.uid());

create or replace function public.get_event_profiles(p_event_slug text)
returns table (id uuid, event_slug text, full_name text, building_description text, skills text[], looking_for text[], created_at timestamptz)
language sql security definer set search_path = public
as $$ select p.id, p.event_slug, p.full_name, p.building_description, p.skills, p.looking_for, p.created_at
from public.public_profiles p where p.event_slug = p_event_slug and p.id <> auth.uid() order by p.created_at asc; $$;

create or replace function public.get_accepted_contacts()
returns table (id uuid, contact_handle text)
language sql security definer set search_path = public
as $$ select case when c.requester_id = auth.uid() then c.receiver_id else c.requester_id end, p.contact_handle
from public.connections c join public.profiles p on p.id = case when c.requester_id = auth.uid() then c.receiver_id else c.requester_id end
where c.status = 'accepted' and (c.requester_id = auth.uid() or c.receiver_id = auth.uid()); $$;

create or replace function public.send_connection(p_receiver_id uuid)
returns public.connections
language plpgsql security definer set search_path = public
as $$
declare v_connection public.connections;
begin
  if auth.uid() is null or auth.uid() = p_receiver_id then raise exception 'invalid receiver'; end if;
  if not exists (
    select 1 from public.profiles me
    join public.public_profiles other on other.event_slug = me.event_slug
    where me.id = auth.uid() and other.id = p_receiver_id
  ) then raise exception 'receiver is not in your event'; end if;
  insert into public.connections (requester_id, receiver_id, status)
  values (auth.uid(), p_receiver_id, 'pending')
  on conflict (requester_id, receiver_id) do update
    set status = case when public.connections.status = 'rejected' then 'pending' else public.connections.status end
  returning * into v_connection;
  return v_connection;
end;
$$;

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.public_profiles to authenticated;
grant select, update on public.connections to authenticated;
grant execute on function public.get_event_profiles(text) to authenticated;
grant execute on function public.get_accepted_contacts() to authenticated;
grant execute on function public.send_connection(uuid) to authenticated;
revoke insert on public.connections from authenticated;

alter publication supabase_realtime add table public.public_profiles;
alter publication supabase_realtime add table public.connections;
