-- CBR Release Tracker — database setup for Supabase.
-- Run once: Supabase dashboard → SQL Editor → New query → paste all of this → Run.
-- Before running, put both members' emails in the list at the bottom. Never commit them: this repository is public.

-- Who may use the board, and which colour/name each email gets.
create table if not exists public.members (
  email  text primary key,
  handle text not null check (handle in ('adli', 'raim'))
);

-- Everything the board saves (edits, ideas, drawings, chat, tags, notepad)
-- lives in one table, grouped by collection.
create table if not exists public.docs (
  col        text not null,
  id         text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
alter table public.docs replica identity full;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where email = lower(auth.email()));
$$;

alter table public.members enable row level security;
alter table public.docs    enable row level security;

drop policy if exists "members see members" on public.members;
create policy "members see members" on public.members
  for select to authenticated using (public.is_member());

drop policy if exists "members read"   on public.docs;
drop policy if exists "members add"    on public.docs;
drop policy if exists "members change" on public.docs;
drop policy if exists "members remove" on public.docs;
create policy "members read"   on public.docs for select to authenticated using (public.is_member());
create policy "members add"    on public.docs for insert to authenticated with check (public.is_member());
create policy "members change" on public.docs for update to authenticated using (public.is_member()) with check (public.is_member());
create policy "members remove" on public.docs for delete to authenticated using (public.is_member());

-- Let signed-in users reach the tables (the rules above still limit them to members).
grant select, insert, update, delete on public.docs to authenticated;
grant select on public.members to authenticated;
grant execute on function public.is_member() to authenticated;
-- The website's release updater (GitHub Actions) reads scheduled releases and ticks
-- their checklist with the project's secret API key, which acts as service_role.
grant select, update on public.docs to service_role;

-- Live updates between the two of you.
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;

-- Cover images: anyone with the link can view, only members can upload.
insert into storage.buckets (id, name, public)
values ('covers', 'covers', true)
on conflict (id) do nothing;
drop policy if exists "members upload covers" on storage.objects;
create policy "members upload covers" on storage.objects
  for insert to authenticated with check (bucket_id = 'covers' and public.is_member());

-- The two members. Emails must be lowercase.
insert into public.members (email, handle) values
  ('RAIM-EMAIL-HERE',      'raim'),
  ('ADLI-EMAIL-HERE',      'adli')
on conflict (email) do update set handle = excluded.handle;
