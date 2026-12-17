-- Explicit privileges for the Supabase API roles.
-- Some projects do not auto-grant table access in `public`; without this the API
-- (service_role) fails with "permission denied for table ...". Safe to re-run.
-- RLS (see 0001) still restricts what `authenticated` can actually see or change.

grant usage on schema public to anon, authenticated, service_role;

-- The API uses the service role for all writes and for authorized reads.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Dashboard / mobile clients read directly under RLS; they never write
-- time_entries or breaks (those go through the API).
grant select on public.profiles, public.shifts, public.time_entries,
                public.breaks, public.break_rules to authenticated;
grant update (name, avatar_path, push_token) on public.profiles to authenticated;
grant insert, update, delete on public.shifts to authenticated;       -- staff only via RLS
grant insert, update, delete on public.break_rules to authenticated;  -- admin only via RLS

-- Nothing is exposed to anonymous visitors.
revoke all on all tables in schema public from anon;

-- Tables created later get the same service_role access.
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
