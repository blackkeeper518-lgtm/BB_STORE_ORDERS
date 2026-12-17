-- ROOM5 screenshot/project assets. Safe to run after room5-project-system.sql.
create table if not exists public.room5_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.room5_workspaces(id) on delete cascade,
  folder_id uuid references public.room5_folders(id) on delete set null,
  title text not null,
  path text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes integer not null default 0,
  public_url text not null default '',
  created_by text not null default 'admin',
  created_at timestamptz not null default now(),
  unique (workspace_id, path)
);

create index if not exists room5_assets_folder_idx
  on public.room5_assets (workspace_id, folder_id, created_at desc);

alter table public.room5_assets enable row level security;

insert into storage.buckets (id, name, public)
values ('room5-assets', 'room5-assets', true)
on conflict (id) do update set public = excluded.public;

comment on table public.room5_assets is 'ROOM5 screenshots and project assets stored by folder';
