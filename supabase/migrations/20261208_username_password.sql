-- Wishlist test-product accounts: nickname + regular password, no email delivery.
-- Requires the original setup.sql tables. Keeps existing wishes and images.
begin;
create schema if not exists wishlist_private;
revoke all on schema wishlist_private from public, anon, authenticated;
alter table public.people add column if not exists registered boolean not null default false;
create table if not exists wishlist_private.guest_tokens (
  token_hash text primary key,
  guest_id uuid not null unique references auth.users(id),
  expires_at timestamptz not null,
  claimed_by uuid references auth.users(id)
);
revoke all on wishlist_private.guest_tokens from public, anon, authenticated;

create or replace function public.wishlist_guest_claim_token()
returns text language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); token text;
begin
  -- The caller's existing signed guest JWT proves ownership, not a supplied ID.
  perform 1 from auth.users where id = caller and is_anonymous is true for update;
  if not found then raise exception 'Existing guest session required'; end if;
  token := replace(gen_random_uuid()::text || gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into wishlist_private.guest_tokens(token_hash, guest_id, expires_at)
    values (encode(sha256(convert_to(token, 'UTF8')), 'hex'), caller, now() + interval '15 minutes')
  on conflict (guest_id) do update set token_hash = excluded.token_hash,
    expires_at = excluded.expires_at, claimed_by = null;
  return token;
end;
$$;
revoke all on function public.wishlist_guest_claim_token() from public, anon;
grant execute on function public.wishlist_guest_claim_token() to authenticated;

create or replace function public.wishlist_profile(p_claim_token text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare caller uuid := auth.uid(); guest uuid; result uuid; metadata jsonb; nickname text; auth_email text;
begin
  -- Locking the Auth row serializes retries; the caller cannot pick another user.
  select raw_user_meta_data, email into metadata, auth_email from auth.users
    where id = caller and is_anonymous is not true and email is not null for update;
  if not found then raise exception 'Account required'; end if;
  nickname := metadata->>'username';
  if nickname is null or nickname !~ '^[a-z0-9_]{3,24}$' or auth_email <> nickname || '@wishlist.invalid' then
    raise exception 'Invalid nickname account';
  end if;
  if p_claim_token is not null then
    if length(p_claim_token) <> 96 then raise exception 'Invalid guest claim'; end if;
    select guest_id into guest from wishlist_private.guest_tokens
      where token_hash = encode(sha256(convert_to(p_claim_token, 'UTF8')), 'hex')
        and expires_at > now() and (claimed_by is null or claimed_by = caller) for update;
    if not found then raise exception 'Guest claim expired. Sign in again without the claim.'; end if;
    update public.people set user_id = caller, registered = true where user_id = guest;
    update wishlist_private.guest_tokens set claimed_by = caller
      where token_hash = encode(sha256(convert_to(p_claim_token, 'UTF8')), 'hex');
  end if;
  select id into result from public.people where user_id = caller order by created_at, id limit 1;
  if result is null then
    insert into public.people(user_id, name, registered)
    values (caller, left(coalesce(nullif(trim(metadata->>'display_name'), ''), 'Friend'), 30), true)
    returning id into result;
  else
    update public.people set registered = true where user_id = caller;
  end if;
  return result;
end;
$$;
revoke all on function public.wishlist_profile(text) from public, anon;
grant execute on function public.wishlist_profile(text) to authenticated;

create or replace function public.wishlist_is_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users
    where id = (select auth.uid()) and is_anonymous is not true and email = (raw_user_meta_data->>'username') || '@wishlist.invalid'
      and (raw_user_meta_data->>'username') ~ '^[a-z0-9_]{3,24}$');
$$;
revoke all on function public.wishlist_is_member() from public, anon;
grant execute on function public.wishlist_is_member() to authenticated;

-- New accounts receive a profile only through wishlist_profile; no arbitrary
-- client inserts or mutable owner IDs. Existing owner policies remain in force.
drop policy if exists people_create on public.people;
revoke insert on public.people from authenticated;
do $$
declare tbl text;
begin
  foreach tbl in array array['people', 'items', 'themes', 'reservations'] loop
    execute format('drop policy if exists wishlist_members_only on public.%I', tbl);
    execute format('create policy wishlist_members_only on public.%I as restrictive for all to authenticated using ((select public.wishlist_is_member())) with check ((select public.wishlist_is_member()))', tbl);
  end loop;
end;
$$;
drop policy if exists wishlist_registered_people on public.people;
create policy wishlist_registered_people on public.people as restrictive for select to authenticated using (registered);
drop policy if exists wishlist_registered_items on public.items;
create policy wishlist_registered_items on public.items as restrictive for select to authenticated
  using (exists (select 1 from public.people p where p.id = person_id and p.registered));
drop policy if exists wishlist_registered_themes on public.themes;
create policy wishlist_registered_themes on public.themes as restrictive for select to authenticated
  using (exists (select 1 from public.people p where p.id = person_id and p.registered));
drop policy if exists wishlist_images_upload on storage.objects;
create policy wishlist_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and (select public.wishlist_is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text);
notify pgrst, 'reload schema';
commit;
