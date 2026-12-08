-- Wishlist: fresh database setup for project zgrfgbcoynmomqrjagqq.
-- Run once in this project's SQL Editor. No old data is imported.
-- Enable Authentication > Sign In / Providers > Anonymous Sign-Ins separately.
begin;

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id),
  name text not null check (char_length(name) between 1 and 30),
  avatar_url text,
  birthday date,
  currency text default 'KGS',
  bg jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index people_user_id_idx on public.people(user_id);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  brand text default '',
  price text default '',
  link text default '',
  description text default '',
  category text not null default 'Other',
  theme text,
  image_url text,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index items_person_id_idx on public.items(person_id);

create table public.themes (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.people(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  emoji text not null default '⭐',
  color integer not null default 0 check (color >= 0),
  created_at timestamptz not null default now()
);
create index themes_person_id_idx on public.themes(person_id);

create table public.reservations (
  item_id uuid primary key references public.items(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  status text not null default 'reserved' check (status in ('reserved', 'bought')),
  created_at timestamptz not null default now()
);
create index reservations_person_id_idx on public.reservations(person_id);

alter table public.people enable row level security;
alter table public.items enable row level security;
alter table public.themes enable row level security;
alter table public.reservations enable row level security;

-- Every visitor gets their own authenticated guest session.
-- Visitors can read wishlists. Only a profile's session can edit it.
revoke all on public.people, public.items, public.themes, public.reservations from anon, authenticated;
grant usage on schema public to authenticated;
grant select, insert on public.people to authenticated;
grant update (name, avatar_url, birthday, currency, bg) on public.people to authenticated;
grant select, insert, delete on public.items to authenticated;
grant update (name, brand, price, link, description, category, theme, image_url, done) on public.items to authenticated;
grant select, insert, delete on public.themes to authenticated;
grant select, insert, delete on public.reservations to authenticated;
grant update (status) on public.reservations to authenticated;

create policy people_read on public.people for select to authenticated using (true);
create policy people_create on public.people for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy people_edit on public.people for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy items_read on public.items for select to authenticated using (true);
create policy items_create on public.items for insert to authenticated
  with check (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())));
create policy items_edit on public.items for update to authenticated
  using (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())));
create policy items_remove on public.items for delete to authenticated
  using (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())));

create policy themes_read on public.themes for select to authenticated using (true);
create policy themes_create on public.themes for insert to authenticated
  with check (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())));
create policy themes_remove on public.themes for delete to authenticated
  using (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())));

-- Hide gift reservations from ALL profiles owned by the recipient's session,
-- including direct API reads. The UI alone is not an access control.
create policy reservations_read on public.reservations for select to authenticated
  using (exists (
    select 1 from public.items i join public.people recipient on recipient.id = i.person_id
    where i.id = item_id and recipient.user_id <> (select auth.uid())
  ));
create policy reservations_create on public.reservations for insert to authenticated
  with check (
    exists (select 1 from public.people giver where giver.id = person_id and giver.user_id = (select auth.uid()))
    and exists (
      select 1 from public.items i join public.people recipient on recipient.id = i.person_id
      where i.id = item_id and not i.done and recipient.user_id <> (select auth.uid())
    )
  );
create policy reservations_edit on public.reservations for update to authenticated
  using (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())));
create policy reservations_remove on public.reservations for delete to authenticated
  using (exists (select 1 from public.people p where p.id = person_id and p.user_id = (select auth.uid())));

-- Public image URLs are part of the existing app. Uploads require a session
-- and a path beginning with that session's user ID. No anonymous writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('images', 'images', true, 10485760, array['image/jpeg', 'image/png']);
create policy wishlist_images_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Optional live updates. These tables are new and have no existing publication.
do $$
declare table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['people', 'items', 'themes', 'reservations'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end $$;

commit;
