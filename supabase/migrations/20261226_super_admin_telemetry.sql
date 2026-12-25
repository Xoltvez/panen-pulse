-- ============================================================================
-- PANENPULSE — Super Admin Website Telemetry, User Session Heartbeats & Auth Security
-- Enables:
--   1. Public website visitor analytics (isolated from officer/portal traffic)
--   2. Real-time authenticated user online heartbeat monitoring
--   3. Auth security event trail (login_success, login_failed, logout)
-- Idempotent: safe to run multiple times on an existing PANENPULSE Supabase project.
-- ============================================================================

-- 1. Public Website Analytics Events
create table if not exists public.site_analytics_events (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  session_id text not null,
  event_type text not null
    check (event_type in ('page_view', 'cta_click', 'engagement_ping', 'funnel_step')),
  path text not null,
  label text,
  category text,
  active_seconds integer not null default 0
    check (active_seconds >= 0 and active_seconds <= 3600),
  device_type text not null default 'desktop'
    check (device_type in ('desktop', 'mobile')),
  referrer text,
  created_at timestamptz not null default now()
);

create index if not exists idx_site_analytics_created_at
  on public.site_analytics_events (created_at desc);

create index if not exists idx_site_analytics_type_created_at
  on public.site_analytics_events (event_type, created_at desc);

create index if not exists idx_site_analytics_visitor_created_at
  on public.site_analytics_events (visitor_id, created_at desc);

alter table public.site_analytics_events enable row level security;

drop policy if exists "Public can insert site analytics events" on public.site_analytics_events;
create policy "Public can insert site analytics events"
  on public.site_analytics_events
  for insert
  to anon, authenticated
  with check (
    length(trim(visitor_id)) between 4 and 120
    and length(trim(session_id)) between 4 and 120
    and length(trim(path)) between 1 and 200
  );

drop policy if exists "Super admin can read site analytics events" on public.site_analytics_events;
create policy "Super admin can read site analytics events"
  on public.site_analytics_events
  for select
  to authenticated
  using (private.is_panenpulse_super_admin());

-- 2. Authenticated User Session Heartbeats (Online Monitoring)
create table if not exists public.user_session_heartbeats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null default 'farmer'
    check (role in ('farmer', 'admin', 'super_admin')),
  region text,
  portal text not null default 'farmer'
    check (portal in ('farmer', 'admin', 'super_admin')),
  current_path text not null default '/dashboard',
  last_seen_at timestamptz not null default now()
);

create index if not exists idx_user_session_heartbeats_last_seen
  on public.user_session_heartbeats (last_seen_at desc);

alter table public.user_session_heartbeats enable row level security;

drop policy if exists "Users upsert own session heartbeat" on public.user_session_heartbeats;
create policy "Users upsert own session heartbeat"
  on public.user_session_heartbeats
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Users update own session heartbeat" on public.user_session_heartbeats;
create policy "Users update own session heartbeat"
  on public.user_session_heartbeats
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Users or super admin read session heartbeats" on public.user_session_heartbeats;
create policy "Users or super admin read session heartbeats"
  on public.user_session_heartbeats
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or private.is_panenpulse_super_admin()
  );

-- 3. Auth Security Events (Login Success, Login Failed, Logout)
create table if not exists public.auth_security_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text,
  actor_name text not null,
  actor_role text not null default 'farmer'
    check (actor_role in ('farmer', 'admin', 'super_admin')),
  portal text not null default 'farmer'
    check (portal in ('farmer', 'admin', 'super_admin')),
  event_type text not null
    check (event_type in ('login_success', 'login_failed', 'logout')),
  details text,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_security_events_created_at
  on public.auth_security_events (created_at desc);

create index if not exists idx_auth_security_events_type_created_at
  on public.auth_security_events (event_type, created_at desc);

alter table public.auth_security_events enable row level security;

drop policy if exists "Clients can insert auth security events" on public.auth_security_events;
create policy "Clients can insert auth security events"
  on public.auth_security_events
  for insert
  to anon, authenticated
  with check (
    length(trim(actor_name)) between 1 and 160
    and (
      user_id is null
      or user_id = (select auth.uid())
    )
  );

drop policy if exists "Super admin can read auth security events" on public.auth_security_events;
create policy "Super admin can read auth security events"
  on public.auth_security_events
  for select
  to authenticated
  using (private.is_panenpulse_super_admin());

-- 4. Enable Realtime Replication Idempotently
do $$
begin
  alter publication supabase_realtime add table public.site_analytics_events;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.user_session_heartbeats;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.auth_security_events;
exception
  when duplicate_object then null;
end $$;
