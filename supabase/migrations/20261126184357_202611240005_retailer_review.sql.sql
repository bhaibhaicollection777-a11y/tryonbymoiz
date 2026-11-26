/*
# Retailer review (approve/reject) and claim logic update

1. Modified Table
- `tryon_private.retailer_applications`: adds rejected_at column and a check preventing both approved and rejected being set.
2. New/Replaced Functions
- `tryon_owner_review_retailer(uuid, boolean)` - approves or rejects an unclaimed application (owner-only).
- `tryon_owner_approve_retailer(uuid)` - now delegates to review_retailer with approve=true.
- `tryon_claim_retailer_trial()` - updated to return 'rejected' for rejected applications.
3. Security
- Review function SECURITY DEFINER, revoked from public/anon/authenticated, granted to authenticated; assert_owner gates access.
*/

alter table tryon_private.retailer_applications
  add column rejected_at timestamptz,
  add constraint retailer_review_decision check (approved_at is null or rejected_at is null);

create function public.tryon_owner_review_retailer(application_id uuid, approve boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform tryon_private.assert_owner();
  if approve is null then raise exception 'A review decision is required'; end if;
  update tryon_private.retailer_applications
    set approved_at = case when approve then coalesce(approved_at, now()) end,
        rejected_at = case when not approve then coalesce(rejected_at, now()) end
    where id = application_id and claimed_at is null;
  if not found then raise exception 'Application unavailable for review'; end if;
end;
$$;

revoke all on function public.tryon_owner_review_retailer(uuid, boolean) from public, anon, authenticated;
grant execute on function public.tryon_owner_review_retailer(uuid, boolean) to authenticated;

create or replace function public.tryon_owner_approve_retailer(application_id uuid)
returns void language sql security definer set search_path = '' as $$
  select public.tryon_owner_review_retailer(application_id, true);
$$;

create or replace function public.tryon_claim_retailer_trial()
returns text language plpgsql security definer set search_path = '' as $$
declare applicant tryon_private.retailer_applications%rowtype;
begin
  select a.* into applicant from tryon_private.retailer_applications a
  join auth.users u on lower(u.email) = a.email
  where u.id = auth.uid() and u.email_confirmed_at is not null for update of a;
  if not found then return 'missing'; end if;
  if applicant.rejected_at is not null then return 'rejected'; end if;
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
