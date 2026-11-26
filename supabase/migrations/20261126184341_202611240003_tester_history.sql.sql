/*
# Tester history RPC

1. New Index
- `tryon_events_tester_history_idx` on tryon_events(user_id, created_at desc, id desc) for session_started/garment_switched.
2. New Functions
- `tryon_owner_tester_history(uuid)` - returns recent session/garment-switch events for all testers or a specific tester (owner-only).
3. Security
- SECURITY DEFINER, revoked from public/anon/authenticated, granted to authenticated; assert_owner gates access.
*/

create index tryon_events_tester_history_idx
  on public.tryon_events (user_id, created_at desc, id desc)
  where event in ('session_started', 'garment_switched');

create function public.tryon_owner_tester_history(tester_id uuid default null)
returns table (
  id text, email text, garment_name text, garment_category text,
  catalog_slug text, event text, created_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform tryon_private.assert_owner();
  return query
    select e.id::text, u.email::text, e.garment_name, e.garment_category,
      e.catalog_slug, e.event, e.created_at
    from public.tryon_events e
    join public.tryon_testers t on t.user_id = e.user_id
    join auth.users u on u.id = e.user_id
    where e.event in ('session_started', 'garment_switched')
      and (tester_id is null or t.user_id = tester_id)
    order by e.created_at desc, e.id desc
    limit 100;
end;
$$;
revoke all on function public.tryon_owner_tester_history(uuid) from public, anon, authenticated;
grant execute on function public.tryon_owner_tester_history(uuid) to authenticated;
