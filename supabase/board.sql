-- supabase/board.sql: the shared board for the GitHub Pages site.
-- This is the migration applied to the Supabase project "Saint Foy Challenge". Run it once in a new project's SQL editor.
-- Everyone can read the board. A skier, signed in anonymously, can add and change only their own row.
-- Nobody can delete rows through the site.

create table public.board (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  runs jsonb not null default '{}'::jsonb check (jsonb_typeof(runs) = 'object' and octet_length(runs::text) <= 20000),
  bars jsonb not null default '{}'::jsonb check (jsonb_typeof(bars) = 'object' and octet_length(bars::text) <= 5000),
  updated bigint not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.board enable row level security;

create policy "Anyone can read the board"
  on public.board for select
  to anon, authenticated
  using (true);

create policy "Skiers add only their own row"
  on public.board for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Skiers change only their own row"
  on public.board for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Live updates: the page hears about changes as they happen.
alter publication supabase_realtime add table public.board;
