-- Public home directory only; no anonymous access to Auth IDs or private fields.
begin;
create or replace function public.wishlist_directory()
returns table(id uuid, name text, avatar_url text, wish_count bigint)
language sql stable security definer set search_path = '' as $$
 select p.id, p.name, p.avatar_url,
 (select count(*) from public.items i where i.person_id = p.id and not i.done)
 from public.people p where p.registered order by p.created_at, p.id;
$$;
revoke all on function public.wishlist_directory() from public;
grant execute on function public.wishlist_directory() to anon, authenticated;
notify pgrst, 'reload schema';
commit;
