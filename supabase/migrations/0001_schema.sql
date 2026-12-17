-- Time Tracker: schema, RLS, triggers, storage.
-- Run in the Supabase SQL editor (or `supabase db push`).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------- enums
do $$ begin
  create type public.user_role as enum ('employee', 'manager', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.entry_status as enum ('pending', 'approved', 'corrected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.shift_status as enum ('scheduled', 'cancelled');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- tables
create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  name                text not null check (char_length(name) between 1 and 100),
  role                public.user_role not null default 'employee',
  weekly_target_hours numeric(5, 2) not null default 40 check (weekly_target_hours between 0 and 168),
  avatar_path         text,
  push_token          text,
  created_at          timestamptz not null default now()
);

create table if not exists public.shifts (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  planned_start timestamptz not null,
  planned_end   timestamptz not null,
  location      text not null default '' check (char_length(location) <= 200),
  status        public.shift_status not null default 'scheduled',
  created_at    timestamptz not null default now(),
  constraint shifts_end_after_start check (planned_end > planned_start)
);
create index if not exists shifts_user_start_idx on public.shifts (user_id, planned_start);
create index if not exists shifts_start_idx on public.shifts (planned_start);

create table if not exists public.time_entries (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles (id) on delete cascade,
  shift_id        uuid references public.shifts (id) on delete set null,
  clock_in        timestamptz not null default now(),
  clock_out       timestamptz,
  status          public.entry_status not null default 'pending',
  corrected_by    uuid references public.profiles (id) on delete set null,
  correction_note text check (char_length(correction_note) <= 500),
  approved_by     uuid references public.profiles (id) on delete set null,
  approved_at     timestamptz,
  created_at      timestamptz not null default now(),
  constraint entries_out_after_in check (clock_out is null or clock_out > clock_in),
  constraint entries_correction_needs_note check (
    status <> 'corrected' or (corrected_by is not null and char_length(btrim(correction_note)) > 0)
  )
);
create index if not exists entries_user_in_idx on public.time_entries (user_id, clock_in desc);
create index if not exists entries_in_idx on public.time_entries (clock_in desc);
-- A user can have at most one open (not clocked out) entry.
create unique index if not exists entries_one_open_per_user
  on public.time_entries (user_id) where clock_out is null;

create table if not exists public.breaks (
  id            uuid primary key default gen_random_uuid(),
  time_entry_id uuid not null references public.time_entries (id) on delete cascade,
  start_at      timestamptz not null default now(),
  end_at        timestamptz,
  constraint breaks_end_after_start check (end_at is null or end_at > start_at)
);
create index if not exists breaks_entry_idx on public.breaks (time_entry_id);
-- At most one running break per entry.
create unique index if not exists breaks_one_open_per_entry
  on public.breaks (time_entry_id) where end_at is null;

create table if not exists public.break_rules (
  id                     uuid primary key default gen_random_uuid(),
  min_work_minutes       integer not null check (min_work_minutes > 0),
  required_break_minutes integer not null check (required_break_minutes > 0),
  unique (min_work_minutes)
);

insert into public.break_rules (min_work_minutes, required_break_minutes)
values (360, 30), (540, 45)
on conflict (min_work_minutes) do nothing;

-- ---------------------------------------------------------------- helpers
-- SECURITY DEFINER so policies on profiles can't recurse into themselves.
create or replace function public.current_user_role()
returns public.user_role
language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_staff()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.current_user_role() in ('manager', 'admin'), false) $$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$ select coalesce(public.current_user_role() = 'admin', false) $$;

revoke all on function public.current_user_role() from public;
revoke all on function public.is_staff() from public;
revoke all on function public.is_admin() from public;
grant execute on function public.current_user_role() to authenticated, service_role;
grant execute on function public.is_staff() to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;

-- ---------------------------------------------------------------- triggers
-- New auth user -> profile. Role is ALWAYS 'employee'; never read from user metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block privilege escalation: only admins (or the service role, where auth.uid() is null)
-- may change role or weekly_target_hours.
create or replace function public.guard_profile_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role
       or new.weekly_target_hours is distinct from old.weekly_target_hours
       or new.id is distinct from old.id then
      raise exception 'Not allowed to change role or target hours' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_update on public.profiles;
create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------- RLS
alter table public.profiles    enable row level security;
alter table public.shifts      enable row level security;
alter table public.time_entries enable row level security;
alter table public.breaks      enable row level security;
alter table public.break_rules enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists profiles_update_admin on public.profiles;
create policy profiles_update_admin on public.profiles
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- shifts: employees read their own, staff read/write all
drop policy if exists shifts_select on public.shifts;
create policy shifts_select on public.shifts
  for select to authenticated using (user_id = auth.uid() or public.is_staff());

drop policy if exists shifts_staff_write on public.shifts;
create policy shifts_staff_write on public.shifts
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- time_entries: read-only from clients. All writes go through the API (service role),
-- which enforces business rules (server timestamps, break rules, correction notes).
drop policy if exists entries_select on public.time_entries;
create policy entries_select on public.time_entries
  for select to authenticated using (user_id = auth.uid() or public.is_staff());

-- breaks: read-only from clients, via entry ownership
drop policy if exists breaks_select on public.breaks;
create policy breaks_select on public.breaks
  for select to authenticated using (
    public.is_staff()
    or exists (
      select 1 from public.time_entries e
      where e.id = breaks.time_entry_id and e.user_id = auth.uid()
    )
  );

-- break_rules: everyone signed-in can read, only admins write
drop policy if exists break_rules_select on public.break_rules;
create policy break_rules_select on public.break_rules
  for select to authenticated using (true);

drop policy if exists break_rules_admin_write on public.break_rules;
create policy break_rules_admin_write on public.break_rules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------- JWT role claim
-- Enable in Dashboard: Authentication > Hooks > Custom Access Token > public.custom_access_token_hook
-- The API still re-reads the role from `profiles` (authoritative); the claim is a convenience.
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare
  claims jsonb := event -> 'claims';
  user_role public.user_role;
begin
  select role into user_role from public.profiles where id = (event ->> 'user_id')::uuid;
  claims := jsonb_set(claims, '{user_role}', to_jsonb(coalesce(user_role, 'employee')));
  return jsonb_set(event, '{claims}', claims);
end;
$$;

grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function public.custom_access_token_hook(jsonb) from authenticated, anon, public;
grant select on public.profiles to supabase_auth_admin;

-- ---------------------------------------------------------------- storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('exports', 'exports', false, 10485760, array['text/csv'])
on conflict (id) do nothing;

-- avatars: each user manages only files under "<uid>/"; staff can read all.
drop policy if exists avatars_select on storage.objects;
create policy avatars_select on storage.objects
  for select to authenticated using (
    bucket_id = 'avatars'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff())
  );

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects
  for update to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
  );
-- exports: no client policies at all; only the API (service role) writes and signs URLs.
