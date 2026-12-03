-- Share report unit and member dropdowns across signed-in devices.
-- Existing shops, sales records, and tombstones are left untouched.
create table if not exists public.report_teams (
  id uuid primary key,
  name text not null check (length(trim(name)) > 0),
  members jsonb not null default '[]'::jsonb check (jsonb_typeof(members) = 'array'),
  is_active boolean not null default true,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists report_teams_name_idx on public.report_teams (lower(trim(name)));
alter table public.report_teams enable row level security;
revoke all on public.report_teams from anon, public;
grant select, insert, update, delete on public.report_teams to authenticated;

drop policy if exists "authenticated shared report teams read" on public.report_teams;
drop policy if exists "authenticated shared report teams insert" on public.report_teams;
drop policy if exists "authenticated shared report teams update" on public.report_teams;
drop policy if exists "authenticated shared report teams delete" on public.report_teams;

create policy "authenticated shared report teams read" on public.report_teams
  for select to authenticated using (true);
create policy "authenticated shared report teams insert" on public.report_teams
  for insert to authenticated with check (true);
create policy "authenticated shared report teams update" on public.report_teams
  for update to authenticated using (true) with check (true);
create policy "authenticated shared report teams delete" on public.report_teams
  for delete to authenticated using (true);

drop trigger if exists report_teams_set_updated_at on public.report_teams;
create trigger report_teams_set_updated_at before update on public.report_teams
  for each row execute function public.set_updated_at();

