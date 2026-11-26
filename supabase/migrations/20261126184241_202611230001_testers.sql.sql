/*
# Tester accounts and per-tester session limits

1. New Tables
- `tryon_testers`: maps a user_id to an expiry and optional daily session limit.
2. Modified Functions
- `reserve_tryon_demo_session()` updated to honor tester expiry and per-tester daily limit.
3. Security
- RLS enabled on `tryon_testers`; revoked from public/anon/authenticated.
- SELECT granted to authenticated; testers can read only their own active grant.
*/

create table public.tryon_testers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  daily_session_limit integer check (daily_session_limit between 1 and 30)
);
alter table public.tryon_testers enable row level security;
revoke all on public.tryon_testers from public, anon, authenticated;
grant select on public.tryon_testers to authenticated;
create policy "Active testers can read their own grant"
on public.tryon_testers for select to authenticated
using (user_id = (select auth.uid()) and expires_at > now());

CREATE OR REPLACE FUNCTION public.reserve_tryon_demo_session()
 RETURNS TABLE(allowed boolean, session_id uuid, max_seconds integer, token_ttl integer, retry_after integer, message text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  caller_id uuid := auth.uid();
  limits public.tryon_demo_limits%rowtype;
  used_seconds integer;
  tester_expiry timestamptz; tester_session_limit integer;
  active_until timestamptz;
  new_session_id uuid;
  utc_day_start timestamptz := date_trunc('day', now() at time zone 'UTC') at time zone 'UTC';
begin
  if caller_id is null then
    raise exception 'Authentication required';
  end if;

  -- Serialize reservations for one user across tabs and application instances.
  perform pg_advisory_xact_lock(hashtextextended(caller_id::text, 0));
  select * into strict limits from public.tryon_demo_limits where id = true;
  select expires_at, daily_session_limit into tester_expiry, tester_session_limit from public.tryon_testers where tryon_testers.user_id = caller_id;
  if tester_expiry is not null then
    if tester_expiry <= now() then
      return query select false, null::uuid, limits.max_session_seconds,
        limits.token_ttl_seconds, 0, 'Tester access expired.'::text;
      return;
    end if;
    limits.daily_reserved_seconds := coalesce(tester_session_limit * limits.max_session_seconds, least(limits.daily_reserved_seconds, limits.max_session_seconds * 15));
  end if;
  select max(lease_until) into active_until
    from public.tryon_demo_sessions where owner_id = caller_id;
  if active_until > now() then
    return query select false, null::uuid, limits.max_session_seconds,
      limits.token_ttl_seconds, ceil(extract(epoch from active_until - now()))::integer,
      'A demo session is active or cooling down. Please wait before starting again.'::text;
    return;
  end if;

  select coalesce(sum(reserved_seconds), 0)::integer into used_seconds
    from public.tryon_demo_sessions
    where owner_id = caller_id and reserved_at >= utc_day_start;
  if used_seconds + limits.max_session_seconds > limits.daily_reserved_seconds then
    return query select false, null::uuid, limits.max_session_seconds,
      limits.token_ttl_seconds, ceil(extract(epoch from utc_day_start + interval '1 day' - now()))::integer,
      'The daily demo allowance is used. It resets at midnight UTC.'::text;
    return;
  end if;

  insert into public.tryon_demo_sessions (owner_id, reserved_seconds, lease_until)
    values (caller_id, limits.max_session_seconds,
      now() + make_interval(secs => limits.max_session_seconds + limits.token_ttl_seconds + 10))
    returning id into new_session_id;
  return query select true, new_session_id, limits.max_session_seconds,
    limits.token_ttl_seconds, 0, ''::text;
end;
$function$;
