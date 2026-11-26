/*
# Brand catalogs, garments, experience events, and allowance RPC

1. New Tables
- `tryon_catalogs`: one per owner brand, with name, slug, published flag, optional logo.
- `tryon_garments`: catalog garment rows with category, prompt, and base64 image.
- `tryon_events`: experience telemetry (camera/session/feedback) written by authenticated users.
2. Security
- RLS enabled on all three tables.
- Catalogs and garments: SELECT to anon+authenticated (published catalogs visible publicly); INSERT/UPDATE/DELETE to authenticated owners only.
- Events: INSERT granted on a restricted column set to authenticated; users record only their own events.
- `tryon_allowance()` is SECURITY DEFINER, revoked from public/anon, granted to authenticated.
3. Important notes
- Owner columns default to auth.uid() so client inserts without user_id succeed.
*/

create table public.tryon_catalogs (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,49}$'),
  published boolean not null default false,
  logo text check (logo is null or (logo ~ '^data:image/jpeg;base64,[a-zA-Z0-9+/=]+$' and char_length(logo) < 200000))
);
create table public.tryon_garments (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references public.tryon_catalogs(owner_id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null check (category in ('Outerwear','Essentials','Pakistani wear')),
  outfit_type text,
  prompt text not null check (char_length(prompt) <= 1300),
  image text not null check (image ~ '^data:image/jpeg;base64,[a-zA-Z0-9+/=]+$' and char_length(image) <= 950000),
  created_at timestamptz not null default now()
);
create index tryon_garments_owner_idx on public.tryon_garments(owner_id, created_at desc);
alter table public.tryon_catalogs enable row level security;
alter table public.tryon_garments enable row level security;
revoke all on public.tryon_catalogs, public.tryon_garments from public, anon, authenticated;
grant select on public.tryon_catalogs, public.tryon_garments to anon, authenticated;
grant insert, update on public.tryon_catalogs to authenticated;
grant insert, delete on public.tryon_garments to authenticated;
create policy "Catalog visibility" on public.tryon_catalogs for select to anon, authenticated
using (published or owner_id = (select auth.uid()));
create policy "Manage own catalog" on public.tryon_catalogs for all to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Garment visibility" on public.tryon_garments for select to anon, authenticated
using (owner_id = (select auth.uid()) or exists (select from public.tryon_catalogs c where c.owner_id = tryon_garments.owner_id and c.published));
create policy "Manage own garments" on public.tryon_garments for all to authenticated
using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create table public.tryon_events (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event text not null check (event in ('camera_ready','camera_failed','session_started','session_failed','feedback')),
  garment_category text,
  garment_match boolean,
  appearance_match boolean,
  created_at timestamptz not null default now(),
  check (garment_category is null or char_length(garment_category) <= 40)
);
alter table public.tryon_events enable row level security;
revoke all on public.tryon_events from public, anon, authenticated;
grant insert (event, garment_category, garment_match, appearance_match) on public.tryon_events to authenticated;
create policy "Record own experience" on public.tryon_events for insert to authenticated
with check (user_id = (select auth.uid()));

create function public.tryon_allowance()
returns table (remaining integer, retry_after integer)
language sql stable security definer set search_path = ''
as $$
  select greatest(0, (
    case when t.daily_session_limit is not null then t.daily_session_limit * l.max_session_seconds
      when t.user_id is not null then least(l.daily_reserved_seconds, 15*l.max_session_seconds)
      else l.daily_reserved_seconds end - coalesce(s.used, 0)
    ) / l.max_session_seconds)::integer,
    greatest(0, ceil(extract(epoch from s.lease_until - now())))::integer
  from public.tryon_demo_limits l
  left join public.tryon_testers t on t.user_id = auth.uid()
  cross join lateral (
    select sum(reserved_seconds) filter (where reserved_at >= (date_trunc('day', now() at time zone 'UTC') at time zone 'UTC')) as used,
      max(lease_until) as lease_until
    from public.tryon_demo_sessions where owner_id = auth.uid()
  ) s
  where l.id and auth.uid() is not null and (t.user_id is null or t.expires_at > now());
$$;
revoke all on function public.tryon_allowance() from public, anon;
grant execute on function public.tryon_allowance() to authenticated;
