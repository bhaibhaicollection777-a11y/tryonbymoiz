/*
# Retailer applications and trial claims

1. New Table
- `tryon_private.retailer_applications`: email, brand, store details, approval/claim timestamps. Revoked from all non-superuser roles.
2. New Functions
- `tryon_submit_retailer(...)` - validates and inserts an application (anon+authenticated).
- `tryon_owner_retailer_applications()` - lists recent applications (owner-only).
- `tryon_owner_approve_retailer(uuid)` - marks an application approved (owner-only).
- `tryon_claim_retailer_trial()` - grants a 72h tester grant to an approved, confirmed applicant (authenticated).
3. Security
- Submit function granted to anon+authenticated (public application form).
- Owner functions SECURITY DEFINER, revoked from public/anon/authenticated, granted to authenticated; assert_owner gates access.
*/

create table tryon_private.retailer_applications (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  brand text not null,
  sells_online boolean not null,
  store_url text,
  use_case text not null check (use_case in ('online','in_store','both')),
  store_count integer check (store_count between 0 and 10000),
  product_count integer not null check (product_count between 1 and 1000000),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  claimed_at timestamptz
);
revoke all on tryon_private.retailer_applications from public, anon, authenticated;

create function public.tryon_submit_retailer(
  contact_email text, business_name text, online boolean, shop_link text,
  intended_use text, physical_locations integer, products integer
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if contact_email is null or length(contact_email)>160 or contact_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
    or business_name is null or length(btrim(business_name)) not between 2 and 100
    or online is null or intended_use is null or intended_use not in ('online','in_store','both')
    or products is null or products not between 1 and 1000000
    or (online and (shop_link is null or length(shop_link)>500 or shop_link !~ '^https?://[^/[:space:]]+'))
    or (intended_use in ('in_store','both') and (physical_locations is null or physical_locations not between 0 and 10000))
  then raise exception 'Invalid retailer details' using errcode='22023'; end if;
  -- An email address can submit one application without creating a tester grant.
  insert into tryon_private.retailer_applications
    (email,brand,sells_online,store_url,use_case,store_count,product_count)
  values (lower(btrim(contact_email)), btrim(business_name), online,
    case when online then shop_link end, intended_use,
    case when intended_use in ('in_store','both') then physical_locations end, products)
  on conflict (email) do nothing;
end;
$$;

create function public.tryon_owner_retailer_applications()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform tryon_private.assert_owner();
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at desc)
    from (select * from tryon_private.retailer_applications
      order by created_at desc limit 100) a), '[]'::jsonb);
end;
$$;

create function public.tryon_owner_approve_retailer(application_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform tryon_private.assert_owner();
  update tryon_private.retailer_applications set approved_at = coalesce(approved_at, now())
  where id = application_id;
  if not found then raise exception 'Application not found'; end if;
end;
$$;

create function public.tryon_claim_retailer_trial()
returns text language plpgsql security definer set search_path = '' as $$
declare applicant tryon_private.retailer_applications%rowtype;
begin
  select a.* into applicant from tryon_private.retailer_applications a
  join auth.users u on lower(u.email) = a.email
  where u.id = auth.uid() and u.email_confirmed_at is not null for update of a;
  if not found then return 'missing'; end if;
  if applicant.approved_at is null then return 'pending'; end if;
  if applicant.claimed_at is not null then return 'claimed'; end if;
  insert into public.tryon_testers(user_id,expires_at,daily_session_limit)
    values(auth.uid(),now()+interval '72 hours',3)
    on conflict (user_id) do nothing;
  if not found then return 'existing'; end if;
  update tryon_private.retailer_applications set claimed_at=now() where id=applicant.id;
  return 'claimed';
end;
$$;

revoke all on function public.tryon_submit_retailer(text,text,boolean,text,text,integer,integer),
  public.tryon_owner_retailer_applications(), public.tryon_owner_approve_retailer(uuid),
  public.tryon_claim_retailer_trial() from public, anon, authenticated;
grant execute on function public.tryon_submit_retailer(text,text,boolean,text,text,integer,integer) to anon, authenticated;
grant execute on function public.tryon_owner_retailer_applications(), public.tryon_owner_approve_retailer(uuid),
  public.tryon_claim_retailer_trial() to authenticated;
