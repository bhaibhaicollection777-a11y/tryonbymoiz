/*
# Owner dashboard, owner identity, and event diagnostics

1. New Schema/Table
- `tryon_private` schema with `platform_owners` table mapping confirmed owner user_id.
2. Modified Tables
- `tryon_events`: adds garment_name, catalog_slug, diagnostic, resolved_at columns; event check expanded with garment_switched.
3. New Functions
- `tryon_private.assert_owner()` - raises 42501 unless caller is the platform owner.
- `tryon_owner_dashboard()` - returns recent events, testers, and 7-day summary as JSONB.
- `tryon_owner_update_tester(uuid, integer, integer)` - updates tester session limit and expiry.
- `tryon_owner_resolve_issue(bigint, boolean)` - marks an issue resolved/unresolved.
4. Security
- `tryon_private` schema and `platform_owners` revoked from all non-superuser roles.
- Owner-only functions are SECURITY DEFINER, revoked from public/anon/authenticated, granted to authenticated (assert_owner gates access).
- Garment UPDATE grant restricted to (name, prompt, image).
5. Important notes
- Seeds platform_owners from the confirmed owner account sheikhmoiz7889@gmail.com. The owner must exist and be email-confirmed before this migration runs.
*/

create schema if not exists tryon_private;
revoke all on schema tryon_private from public, anon, authenticated;

create table tryon_private.platform_owners (
  user_id uuid primary key references auth.users(id) on delete cascade
);
revoke all on tryon_private.platform_owners from public, anon, authenticated;

do $$
begin
  insert into tryon_private.platform_owners (user_id)
  select id from auth.users
  where lower(email) = 'sheikhmoiz7889@gmail.com' and email_confirmed_at is not null;
  if not found then raise exception 'Confirmed Try On Studio owner is required'; end if;
end;
$$;

create function tryon_private.assert_owner()
returns void language plpgsql stable set search_path = '' as $$
begin
  if not exists (select 1 from tryon_private.platform_owners where user_id = auth.uid()) then
    raise exception 'Owner access required' using errcode = '42501';
  end if;
end;
$$;
revoke all on function tryon_private.assert_owner() from public, anon, authenticated;

alter table public.tryon_events
  add column garment_name text check (char_length(garment_name) <= 80),
  add column catalog_slug text check (catalog_slug ~ '^[a-z0-9][a-z0-9-]{0,49}$'),
  add column diagnostic text check (char_length(diagnostic) <= 240),
  add column resolved_at timestamptz;
grant insert (garment_name, catalog_slug, diagnostic) on public.tryon_events to authenticated;
alter table public.tryon_events drop constraint tryon_events_event_check;
alter table public.tryon_events add constraint tryon_events_event_check
  check (event in ('camera_ready','camera_failed','session_started','session_failed','feedback','garment_switched'));
create index tryon_events_recent_idx on public.tryon_events (created_at desc);

create function public.tryon_owner_dashboard()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform tryon_private.assert_owner();
  return jsonb_build_object(
    'events', coalesce((
      select jsonb_agg(to_jsonb(e) order by e.created_at desc)
      from (
        select e.id::text, e.event, e.garment_name, e.garment_category, e.catalog_slug,
               e.diagnostic, e.garment_match, e.appearance_match, e.created_at, e.resolved_at, u.email
        from public.tryon_events e join auth.users u on u.id = e.user_id
        order by e.created_at desc, e.id desc limit 100
      ) e
    ), '[]'::jsonb),
    'testers', coalesce((
      select jsonb_agg(to_jsonb(t) order by t.email)
      from (
        select t.user_id, t.expires_at, t.daily_session_limit, u.email,
          (select count(*) from public.tryon_demo_sessions s where s.owner_id = t.user_id
            and s.reserved_at >= (date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')) as used_today
        from public.tryon_testers t join auth.users u on u.id = t.user_id
        order by u.email limit 200
      ) t
    ), '[]'::jsonb),
    'summary', (
      select jsonb_build_object(
        'started', count(*) filter (where event = 'session_started'),
        'failures', count(*) filter (where event in ('camera_failed','session_failed')),
        'feedback', count(*) filter (where event = 'feedback')
      ) from public.tryon_events where created_at >= now() - interval '7 days'
    )
  );
end;
$$;

create function public.tryon_owner_update_tester(tester_id uuid, session_limit integer, access_days integer)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform tryon_private.assert_owner();
  if session_limit is null or session_limit not between 1 and 30
      or access_days is null or access_days not between 0 and 90 then
    raise exception 'Invalid access settings' using errcode = '22023';
  end if;
  update public.tryon_testers set daily_session_limit = session_limit,
    expires_at = now() + make_interval(days => access_days)
  where user_id = tester_id;
  if not found then raise exception 'Tester account not found'; end if;
end;
$$;

create function public.tryon_owner_resolve_issue(event_id bigint, resolved boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform tryon_private.assert_owner();
  update public.tryon_events set resolved_at = case when resolved then now() else null end
  where id = event_id and (event in ('camera_failed','session_failed')
    or (event = 'feedback' and (garment_match is false or appearance_match is false)));
  if not found then raise exception 'Issue not found'; end if;
end;
$$;

revoke all on function public.tryon_owner_dashboard(), public.tryon_owner_update_tester(uuid, integer, integer),
  public.tryon_owner_resolve_issue(bigint, boolean) from public, anon, authenticated;
grant execute on function public.tryon_owner_dashboard(), public.tryon_owner_update_tester(uuid, integer, integer),
  public.tryon_owner_resolve_issue(bigint, boolean) to authenticated;

grant update (name, prompt, image) on public.tryon_garments to authenticated;
