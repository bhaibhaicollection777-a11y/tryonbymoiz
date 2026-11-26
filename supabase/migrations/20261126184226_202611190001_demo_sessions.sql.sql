/*
# Demo sessions and daily allowance

1. New Tables
- `tryon_demo_limits`: singleton row holding max session seconds, token TTL, and daily reserved seconds budget.
- `tryon_demo_sessions`: one row per reserved demo session, keyed by owner, with reserved seconds and lease expiry.
2. Security
- RLS enabled on both tables. `tryon_demo_limits` is locked down (no anon/authenticated grants).
- `tryon_demo_sessions`: SELECT granted to authenticated; owners can read only their own rows.
- `reserve_tryon_demo_session()` is SECURITY DEFINER, revoked from public/anon, granted to authenticated.
3. Important notes
- The reservation function serializes per-user reservations with an advisory lock and enforces daily budget and cooldown.
*/

create table public.tryon_demo_limits (
  id boolean primary key default true check (id),
  max_session_seconds integer not null default 30 check (max_session_seconds between 10 and 120),
  token_ttl_seconds integer not null default 15 check (token_ttl_seconds between 5 and 60),
  daily_reserved_seconds integer not null default 600 check (daily_reserved_seconds >= max_session_seconds)
);
insert into public.tryon_demo_limits (id) values (true);
alter table public.tryon_demo_limits enable row level security;
revoke all on public.tryon_demo_limits from anon, authenticated;

create table public.tryon_demo_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  reserved_at timestamptz not null default now(),
  reserved_seconds integer not null check (reserved_seconds between 10 and 120),
  lease_until timestamptz not null
);
create index tryon_demo_sessions_owner_time on public.tryon_demo_sessions(owner_id, reserved_at);
alter table public.tryon_demo_sessions enable row level security;
revoke all on public.tryon_demo_sessions from anon, authenticated;
grant select on public.tryon_demo_sessions to authenticated;
create policy "Owners can read their own demo sessions"
  on public.tryon_demo_sessions for select to authenticated
  using (owner_id = (select auth.uid()));

create or replace function public.reserve_tryon_demo_session()
returns table (
  allowed boolean,
  session_id uuid,
  max_seconds integer,
  token_ttl integer,
  retry_after integer,
  message text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  user_id uuid := auth.uid();
  limits public.tryon_demo_limits%rowtype;
  used_seconds integer;
  active_until timestamptz;
  new_session_id uuid;
  utc_day_start timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
begin
  if user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Serialize reservations for one user across tabs and application instances.
  perform pg_advisory_xact_lock(hashtextextended(user_id::text, 0));
  select * into strict limits from public.tryon_demo_limits where id = true;
  select max(lease_until) into active_until
    from public.tryon_demo_sessions where owner_id = user_id;
  if active_until > now() then
    return query select false, null::uuid, limits.max_session_seconds,
      limits.token_ttl_seconds, ceil(extract(epoch from active_until - now()))::integer,
      'A demo session is active or cooling down. Please wait before starting again.'::text;
    return;
  end if;

  select coalesce(sum(reserved_seconds), 0)::integer into used_seconds
    from public.tryon_demo_sessions
    where owner_id = user_id and reserved_at >= utc_day_start;
  if used_seconds + limits.max_session_seconds > limits.daily_reserved_seconds then
    return query select false, null::uuid, limits.max_session_seconds,
      limits.token_ttl_seconds, ceil(extract(epoch from utc_day_start + interval '1 day' - now()))::integer,
      'The daily demo allowance is used. It resets at midnight UTC.'::text;
    return;
  end if;

  insert into public.tryon_demo_sessions (owner_id, reserved_seconds, lease_until)
    values (user_id, limits.max_session_seconds,
      now() + make_interval(secs => limits.max_session_seconds + limits.token_ttl_seconds + 10))
    returning id into new_session_id;
  return query select true, new_session_id, limits.max_session_seconds,
    limits.token_ttl_seconds, 0, ''::text;
end;
$$;

revoke all on function public.reserve_tryon_demo_session() from public, anon;
grant execute on function public.reserve_tryon_demo_session() to authenticated;
