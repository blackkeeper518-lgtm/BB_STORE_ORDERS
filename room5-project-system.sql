-- ROOM 5 · PROJECT + SYSTEM CONTROL
-- Supabase project: qdbvkxpxfijogbhdqugi (⚡ROOM5)
-- Run only in the clean ROOM5 Supabase project.
-- Main BB STORE order Supabase must not receive these tables.

create extension if not exists pgcrypto;

-- ============================================================
-- PROJECT VAULT
-- ============================================================

create table if not exists public.room5_workspaces (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique default 'ROOM_05',
  name text not null default 'BB STORE PROJECT + SYSTEM CONTROL',
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room5_folders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.room5_workspaces(id) on delete cascade,
  parent_id uuid references public.room5_folders(id) on delete cascade,
  name text not null,
  slug text not null,
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, parent_id, slug)
);

create table if not exists public.room5_code_files (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.room5_workspaces(id) on delete cascade,
  folder_id uuid references public.room5_folders(id) on delete set null,
  title text not null,
  slug text not null,
  path text not null,
  language text not null default 'text',
  kind text not null default 'code' check (kind in ('code', 'sql', 'workflow', 'document', 'config', 'note', 'other')),
  content text not null default '',
  description text,
  version integer not null default 1,
  checksum text,
  size_bytes integer not null default 0,
  is_favorite boolean not null default false,
  is_active boolean not null default true,
  source text not null default 'room5-project-vault',
  updated_by text not null default 'admin',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, path)
);

create table if not exists public.room5_code_revisions (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.room5_code_files(id) on delete cascade,
  workspace_id uuid not null references public.room5_workspaces(id) on delete cascade,
  version integer not null,
  title text not null,
  language text not null,
  content text not null,
  checksum text,
  size_bytes integer not null default 0,
  change_note text,
  created_by text not null default 'admin',
  created_at timestamptz not null default now(),
  unique (file_id, version)
);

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

create table if not exists public.room5_work_notes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.room5_workspaces(id) on delete cascade,
  file_id uuid references public.room5_code_files(id) on delete set null,
  message_type text not null default 'note' check (message_type in ('note', 'question', 'answer', 'decision', 'repair_log')),
  body text not null,
  created_by text not null default 'admin',
  created_at timestamptz not null default now()
);

-- ============================================================
-- SYSTEM CONTROL / PIPELINE MONITOR
-- ============================================================

create table if not exists public.room5_pipeline_heartbeats (
  id uuid primary key default gen_random_uuid(),
  pipeline_key text not null,
  stage_key text not null,
  workflow_name text,
  node_name text,
  status text not null default 'UNKNOWN' check (status in ('HEALTHY', 'WARNING', 'ERROR', 'STALE', 'UNKNOWN')),
  last_seen_at timestamptz,
  last_success_at timestamptz,
  last_input_at timestamptz,
  last_output_at timestamptz,
  input_count bigint not null default 0,
  output_count bigint not null default 0,
  error_code text,
  error_message text,
  run_id text,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (pipeline_key, stage_key)
);

create table if not exists public.room5_pipeline_runs (
  id uuid primary key default gen_random_uuid(),
  pipeline_key text not null,
  stage_key text,
  workflow_name text,
  node_name text,
  run_id text,
  started_at timestamptz,
  finished_at timestamptz,
  status text not null default 'RUNNING' check (status in ('RUNNING', 'SUCCESS', 'WARNING', 'ERROR', 'CANCELLED', 'UNKNOWN')),
  input_count bigint not null default 0,
  output_count bigint not null default 0,
  error_code text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.room5_system_alerts (
  id uuid primary key default gen_random_uuid(),
  pipeline_key text not null,
  stage_key text,
  severity text not null default 'WARNING' check (severity in ('NOTICE', 'WARNING', 'CRITICAL')),
  alert_code text not null,
  title text not null,
  message text not null,
  fingerprint text not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  occurrence_count integer not null default 1,
  is_open boolean not null default true,
  resolved_at timestamptz,
  resolved_by text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (fingerprint)
);

-- ============================================================
-- INDEXES
-- ============================================================

create index if not exists room5_folders_workspace_idx
  on public.room5_folders (workspace_id, parent_id, sort_order, name);

create index if not exists room5_code_files_workspace_idx
  on public.room5_code_files (workspace_id, folder_id, updated_at desc);

create index if not exists room5_code_files_language_idx
  on public.room5_code_files (workspace_id, language, updated_at desc);

create index if not exists room5_code_revisions_file_idx
  on public.room5_code_revisions (file_id, created_at desc);

create index if not exists room5_assets_folder_idx
  on public.room5_assets (workspace_id, folder_id, created_at desc);

create index if not exists room5_work_notes_workspace_idx
  on public.room5_work_notes (workspace_id, created_at desc);

create index if not exists room5_heartbeats_status_idx
  on public.room5_pipeline_heartbeats (status, updated_at desc);

create index if not exists room5_runs_pipeline_idx
  on public.room5_pipeline_runs (pipeline_key, created_at desc);

create index if not exists room5_alerts_open_idx
  on public.room5_system_alerts (is_open, severity, last_seen_at desc);

-- ============================================================
-- UPDATED_AT TRIGGER
-- ============================================================

create or replace function public.room5_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists room5_workspaces_touch_updated_at on public.room5_workspaces;
create trigger room5_workspaces_touch_updated_at
before update on public.room5_workspaces
for each row execute function public.room5_touch_updated_at();

drop trigger if exists room5_folders_touch_updated_at on public.room5_folders;
create trigger room5_folders_touch_updated_at
before update on public.room5_folders
for each row execute function public.room5_touch_updated_at();

drop trigger if exists room5_code_files_touch_updated_at on public.room5_code_files;
create trigger room5_code_files_touch_updated_at
before update on public.room5_code_files
for each row execute function public.room5_touch_updated_at();

drop trigger if exists room5_pipeline_heartbeats_touch_updated_at on public.room5_pipeline_heartbeats;
create trigger room5_pipeline_heartbeats_touch_updated_at
before update on public.room5_pipeline_heartbeats
for each row execute function public.room5_touch_updated_at();

-- ============================================================
-- SEED WORKSPACE + FOLDERS
-- ============================================================

insert into public.room5_workspaces (room_code, name, description)
values (
  'ROOM_05',
  'BB STORE PROJECT + SYSTEM CONTROL',
  'คลังโค้ด โปรเจกต์ โน้ต และศูนย์ตรวจสุขภาพระบบหลังบ้าน'
)
on conflict (room_code) do nothing;

insert into public.room5_folders (workspace_id, name, slug, description, sort_order)
select id, folder_name, folder_slug, folder_description, folder_order
from public.room5_workspaces
cross join (values
  ('n8n', 'n8n', 'โหนดและ workflow ของ n8n', 10),
  ('supabase', 'supabase', 'SQL schema และคำสั่งฐานข้อมูล', 20),
  ('frontend', 'frontend', 'โค้ดหน้าเว็บและ canonical readers', 30),
  ('notes', 'notes', 'โน้ตและการคุยงานกับจาร์ย', 40),
  ('monitoring', 'monitoring', 'คู่มือ heartbeat pipeline และ incident log', 50)
) as seed(folder_name, folder_slug, folder_description, folder_order)
where room_code = 'ROOM_05'
on conflict (workspace_id, parent_id, slug) do nothing;

-- ============================================================
-- SECURITY
-- ============================================================
-- Keep the API closed to anon/authenticated clients.
-- The ROOM 5 server-side service role bypasses RLS and is the intended reader/writer.

alter table public.room5_workspaces enable row level security;
alter table public.room5_folders enable row level security;
alter table public.room5_code_files enable row level security;
alter table public.room5_code_revisions enable row level security;
alter table public.room5_assets enable row level security;
alter table public.room5_work_notes enable row level security;
alter table public.room5_pipeline_heartbeats enable row level security;
alter table public.room5_pipeline_runs enable row level security;
alter table public.room5_system_alerts enable row level security;

comment on table public.room5_workspaces is 'ROOM 5 Project + System Control workspace';
comment on table public.room5_folders is 'ROOM 5 project folder tree';
comment on table public.room5_code_files is 'Portable source code and project files';
comment on table public.room5_code_revisions is 'Immutable source snapshots for rollback';
comment on table public.room5_assets is 'ROOM5 screenshots and project assets stored by folder';
comment on table public.room5_work_notes is 'Notes and communication logs for project work';
comment on table public.room5_pipeline_heartbeats is 'Latest health checkpoint for each pipeline stage';
comment on table public.room5_pipeline_runs is 'Historical n8n and pipeline run records';
comment on table public.room5_system_alerts is 'Open and resolved backend/system alerts';
