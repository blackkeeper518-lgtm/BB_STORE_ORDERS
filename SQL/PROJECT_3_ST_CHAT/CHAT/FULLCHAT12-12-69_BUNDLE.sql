-- ============================================================
-- ROOM 02 · FULL CHAT WEB CONTRACT BUNDLE
-- Clean migration for a fresh Chat Supabase project.
--
-- Used by the current BB_STORE web/server:
--   * Cust_Chat⭐BINARY_xXx_STAR      customer message lane
--   * Pg_Chat⭐BINARY_xXx_STAR        page/admin message lane
--   * 🌠BINARY_xXx_CHAT_HUB           one latest row per room
--   * inbox_alerts                    bell/event cursor
--   * 🌈MILKY_WAY_xXx_TOKEN _PAGE     page status/token registry
--   * line_channels / line_messages  LINE web surface
--   * 🏴‍☠️SIRIUS_xXx_CRASH            health/manual surface
--
-- Removed from the old bundle:
--   * v_order_rooms_current_cutoff (no current server query)
--   * duplicate/redundant indexes
--   * unrelated delivery tables (owned by another bundle)
--
-- Important contracts:
--   * message_row_id is the row cursor used by the web history/activity API.
--   * message_id is the provider-message identity and is unique per lane.
--   * message_id is the only message de-duplication key for both chat lanes.
--   * inbox_alerts keeps its existing bell contract in this round.
--   * tracking fields update an existing Pg_Chat row; they do not define a room.
--
-- Run in the Chat Supabase project. This file is intentionally non-destructive:
-- it creates/extends the contract but does not delete existing data.
-- ============================================================

begin;

-- Keep dedupe_key for compatibility, but retire it as a conflict key.
-- Existing values are cleared; message_id/chat_link_key are the active keys.
drop view if exists public."🌠BINARY_xXx_CHAT_HUB";
alter table if exists public."Cust_Chat⭐BINARY_xXx_STAR" add column if not exists dedupe_key text;
alter table if exists public."Pg_Chat⭐BINARY_xXx_STAR" add column if not exists dedupe_key text;
alter table if exists public."Cust_Chat⭐BINARY_xXx_STAR" alter column dedupe_key drop not null;
alter table if exists public."Pg_Chat⭐BINARY_xXx_STAR" alter column dedupe_key drop not null;
alter table if exists public."Cust_Chat⭐BINARY_xXx_STAR" drop constraint if exists "Cust_Chat⭐BINARY_xXx_STAR_dedupe_key_key";
alter table if exists public."Pg_Chat⭐BINARY_xXx_STAR" drop constraint if exists "Pg_Chat⭐BINARY_xXx_STAR_dedupe_key_key";
update public."Cust_Chat⭐BINARY_xXx_STAR" set dedupe_key = null where dedupe_key is not null;
update public."Pg_Chat⭐BINARY_xXx_STAR" set dedupe_key = null where dedupe_key is not null;

-- ------------------------------------------------------------
-- Shared page registry used by the web and server.
-- ------------------------------------------------------------
create or replace function public.touch_milky_way_token_page_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public."🌈MILKY_WAY_xXx_TOKEN _PAGE" (
  page_id text primary key,
  page_name text,
  access_token text,
  status text default 'ON',
  status_web text default 'ON',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

drop trigger if exists milky_way_token_page_touch_updated_at
  on public."🌈MILKY_WAY_xXx_TOKEN _PAGE";
create trigger milky_way_token_page_touch_updated_at
before update on public."🌈MILKY_WAY_xXx_TOKEN _PAGE"
for each row execute function public.touch_milky_way_token_page_updated_at();

-- ------------------------------------------------------------
-- Customer chat lane.
-- Keep the n8n pass-through fields and the web read contract together.
-- ------------------------------------------------------------
create table if not exists public."Cust_Chat⭐BINARY_xXx_STAR" (
  message_row_id bigint generated always as identity primary key,
  page_id text not null,
  page_name text,
  portal_key text,
  "threadId" text,
  thread_id text not null,
  customer_id text,
  customer_name text,
  recipient_id text,
  recipient_name text,
  facebook_name text,
  profile_picture_url text,
  phone text,
  message_id text,
  dedupe_key text,
  chat_link_key text,
  tracking_number text,
  drakside_tracking_message text,
  facebook_tracking_message text,
  facebook_tracking_status text,
  facebook_tracking_sent_at timestamptz,
  parcel_status_emoji text,
  speaker text not null default 'customer',
  is_sent boolean not null default false,
  "time" timestamptz,
  occurred_at timestamptz not null default now(),
  time_th text,
  message_time_display text,
  has_attachment boolean not null default false,
  attachment_type text,
  attachment_url text,
  attachment_urls jsonb not null default '[]'::jsonb,
  attachments_raw jsonb not null default '[]'::jsonb,
  sticker_url text,
  shares_link text,
  message_text text,
  customer_message_text text,
  customer_message_time_th text,
  page_latest_message text,
  page_message_time_th text,
  source_lane text,
  sync_status text default 'READY_TO_SAVE'
);

alter table public."Cust_Chat⭐BINARY_xXx_STAR"
  add column if not exists customer_message_time_th text;
alter table public."Cust_Chat⭐BINARY_xXx_STAR"
  add column if not exists facebook_tracking_message text;
alter table public."Cust_Chat⭐BINARY_xXx_STAR"
  add column if not exists facebook_tracking_status text;
alter table public."Cust_Chat⭐BINARY_xXx_STAR"
  add column if not exists facebook_tracking_sent_at timestamptz;

-- Web history, room filtering, message idempotency and parcel lookup.
create index if not exists idx_cust_chat_room_cursor
  on public."Cust_Chat⭐BINARY_xXx_STAR" (page_id, thread_id, occurred_at desc, message_row_id desc);
drop index if exists public.uq_cust_chat_message_id_key cascade;
create unique index if not exists uq_cust_chat_message_id_key
  on public."Cust_Chat⭐BINARY_xXx_STAR" (message_id);
create index if not exists idx_cust_chat_phone
  on public."Cust_Chat⭐BINARY_xXx_STAR" (phone)
  where phone is not null and btrim(phone) <> '';
create index if not exists idx_cust_chat_tracking
  on public."Cust_Chat⭐BINARY_xXx_STAR" (tracking_number)
  where tracking_number is not null and btrim(tracking_number) <> '';

-- ------------------------------------------------------------
-- Page/admin chat lane.
-- ------------------------------------------------------------
create table if not exists public."Pg_Chat⭐BINARY_xXx_STAR" (
  message_row_id bigint generated always as identity primary key,
  page_id text not null,
  page_name text,
  portal_key text,
  "threadId" text,
  thread_id text not null,
  customer_id text,
  customer_name text,
  recipient_id text,
  recipient_name text,
  facebook_name text,
  profile_picture_url text,
  phone text,
  message_id text,
  dedupe_key text,
  chat_link_key text,
  tracking_number text,
  drakside_tracking_message text,
  facebook_tracking_message text,
  facebook_tracking_status text,
  facebook_tracking_sent_at timestamptz,
  parcel_status_emoji text,
  speaker text not null default 'page',
  is_sent boolean not null default true,
  "time" timestamptz,
  occurred_at timestamptz not null default now(),
  time_th text,
  message_time_display text,
  has_attachment boolean not null default false,
  attachment_type text,
  attachment_url text,
  attachment_urls jsonb not null default '[]'::jsonb,
  attachments_raw jsonb not null default '[]'::jsonb,
  sticker_url text,
  shares_link text,
  message_text text,
  page_message_text text,
  customer_latest_message text,
  customer_message_time_th text,
  page_latest_message text,
  page_message_time_th text,
  source_lane text,
  sync_status text default 'READY_TO_SAVE'
);

alter table public."Pg_Chat⭐BINARY_xXx_STAR"
  add column if not exists page_message_time_th text;
alter table public."Pg_Chat⭐BINARY_xXx_STAR"
  add column if not exists facebook_tracking_message text;
alter table public."Pg_Chat⭐BINARY_xXx_STAR"
  add column if not exists facebook_tracking_status text;
alter table public."Pg_Chat⭐BINARY_xXx_STAR"
  add column if not exists facebook_tracking_sent_at timestamptz;

create index if not exists idx_pg_chat_room_cursor
  on public."Pg_Chat⭐BINARY_xXx_STAR" (page_id, thread_id, occurred_at desc, message_row_id desc);
drop index if exists public.uq_pg_chat_message_id_key cascade;
create unique index if not exists uq_pg_chat_message_id_key
  on public."Pg_Chat⭐BINARY_xXx_STAR" (message_id);
create index if not exists idx_pg_chat_tracking
  on public."Pg_Chat⭐BINARY_xXx_STAR" (tracking_number)
  where tracking_number is not null and btrim(tracking_number) <> '';

-- ------------------------------------------------------------
-- Bell/event lane.
-- ------------------------------------------------------------
create table if not exists public.inbox_alerts (
  alert_id bigint generated always as identity primary key,
  dedupe_key text not null,
  alert_type text not null,
  page_id text not null,
  page_name text,
  thread_id text not null,
  facebook_name text,
  preview text,
  order_number text,
  occurred_at timestamptz not null default now(),
  alert_time_display text,
  constraint inbox_alerts_dedupe_key_key unique (dedupe_key)
);

alter table public.inbox_alerts add column if not exists page_name text;
create index if not exists idx_inbox_alerts_recent
  on public.inbox_alerts (occurred_at desc, alert_id desc);
create index if not exists idx_inbox_alerts_room_recent
  on public.inbox_alerts (page_id, thread_id, occurred_at desc, alert_id desc);
create index if not exists idx_inbox_alerts_new_order_cutoff
  on public.inbox_alerts (occurred_at, page_id, thread_id)
  where alert_type = 'new_order';

-- ------------------------------------------------------------
-- LINE web surface.
-- ------------------------------------------------------------
create table if not exists public.line_channels (
  id bigint generated by default as identity primary key,
  channel_id text not null unique,
  channel_name text not null,
  oa_id text not null unique,
  channel_access_token text not null,
  channel_secret text,
  is_active boolean not null default true,
  status text not null default 'ON',
  status_web text not null default 'ON',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.line_messages (
  id bigint generated by default as identity primary key,
  channel text not null default 'line',
  conversation_id text not null,
  event_id text not null unique,
  line_user_id text not null,
  line_message_id text,
  message_type text,
  message_text text,
  reply_token text,
  direction text not null default 'incoming',
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  source text,
  destination text,
  event_type text,
  source_type text,
  group_id text,
  room_id text,
  event_timestamp bigint,
  raw_event jsonb,
  display_name text,
  profile_picture_url text,
  message_id text,
  oa_id text,
  user_id text,
  text text,
  speaker text,
  raw_payload jsonb,
  is_message_event boolean,
  webhook_event_id text,
  content text,
  customer_name text,
  media_url text,
  image_url text,
  attachment_url text,
  content_url text,
  file_url text,
  sticker_id text
);

create index if not exists idx_line_messages_user on public.line_messages (line_user_id);
create index if not exists idx_line_messages_conversation on public.line_messages (conversation_id);
create index if not exists idx_line_messages_destination on public.line_messages (destination);
create index if not exists idx_line_messages_recent on public.line_messages (created_at desc, destination, conversation_id, line_user_id);

-- ------------------------------------------------------------
-- CHAT_HUB: one latest source row per page/thread room.
-- The view exposes the fields used by the web and preserves n8n times.
-- ------------------------------------------------------------
create view public."🌠BINARY_xXx_CHAT_HUB"
with (security_invoker = false) as
with latest_cust as (
  select distinct on (c.page_id, c.thread_id)
    'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
    c.message_row_id, c.page_id, c.page_name, c.portal_key, c.thread_id,
    c.customer_id, c.customer_name, c.recipient_id, c.facebook_name, c.profile_picture_url,
    c.phone, c.message_id, c.dedupe_key, c.chat_link_key, c.tracking_number,
    c.drakside_tracking_message, c.facebook_tracking_message, c.facebook_tracking_status,
    c.facebook_tracking_sent_at, c.parcel_status_emoji, c.speaker, c.is_sent,
    c."time", c.occurred_at, c.time_th, c.message_time_display,
    c.customer_message_time_th, null::text as page_message_time_th,
    c.has_attachment, c.attachment_type, c.customer_message_text as preview,
    c.source_lane, c.sync_status
  from public."Cust_Chat⭐BINARY_xXx_STAR" c
  where c.occurred_at >= now() - interval '2 days'
    and nullif(trim(c.page_id), '') is not null
    and nullif(trim(c.thread_id), '') is not null
  order by c.page_id, c.thread_id, c.occurred_at desc nulls last, c.message_row_id desc
), latest_pg as (
  select distinct on (p.page_id, p.thread_id)
    'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
    p.message_row_id, p.page_id, p.page_name, p.portal_key, p.thread_id,
    p.customer_id, p.customer_name, p.recipient_id, p.facebook_name, p.profile_picture_url,
    p.phone, p.message_id, p.dedupe_key, p.chat_link_key, p.tracking_number,
    p.drakside_tracking_message, p.facebook_tracking_message, p.facebook_tracking_status,
    p.facebook_tracking_sent_at, p.parcel_status_emoji, p.speaker, p.is_sent,
    p."time", p.occurred_at, p.time_th, p.message_time_display,
    null::text as customer_message_time_th, p.page_message_time_th,
    p.has_attachment, p.attachment_type, p.page_message_text as preview,
    p.source_lane, p.sync_status
  from public."Pg_Chat⭐BINARY_xXx_STAR" p
  where p.occurred_at >= now() - interval '2 days'
    and nullif(trim(p.page_id), '') is not null
    and nullif(trim(p.thread_id), '') is not null
  order by p.page_id, p.thread_id, p.occurred_at desc nulls last, p.message_row_id desc
), both_sides as (
  select * from latest_cust
  union all
  select * from latest_pg
)
select distinct on (page_id, thread_id) *
from both_sides
order by page_id, thread_id, occurred_at desc nulls last, message_row_id desc,
  (source_table = 'Cust_Chat⭐BINARY_xXx_STAR'::text) desc;

-- ------------------------------------------------------------
-- Minimal health/manual table retained because the web checks it.
-- ------------------------------------------------------------
create table if not exists public."🏴‍☠️SIRIUS_xXx_CRASH" (
  case_id text primary key,
  branch text not null default '',
  carrier_employee text not null default '',
  area text not null default '',
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- API visibility. All reads/writes are server-side service_role.
-- ------------------------------------------------------------
revoke all on public."🌈MILKY_WAY_xXx_TOKEN _PAGE" from anon, authenticated;
revoke all on public."Cust_Chat⭐BINARY_xXx_STAR" from anon, authenticated;
revoke all on public."Pg_Chat⭐BINARY_xXx_STAR" from anon, authenticated;
revoke all on public.inbox_alerts from anon, authenticated;
revoke all on public.line_channels from anon, authenticated;
revoke all on public.line_messages from anon, authenticated;
revoke all on public."🌠BINARY_xXx_CHAT_HUB" from anon, authenticated;
revoke all on public."🏴‍☠️SIRIUS_xXx_CRASH" from anon, authenticated;

grant select, insert, update, delete on public."🌈MILKY_WAY_xXx_TOKEN _PAGE" to service_role;
grant select, insert, update, delete on public."Cust_Chat⭐BINARY_xXx_STAR" to service_role;
grant select, insert, update, delete on public."Pg_Chat⭐BINARY_xXx_STAR" to service_role;
grant select, insert, update on public.inbox_alerts to service_role;
grant select, insert, update, delete on public.line_channels to service_role;
grant select, insert, update, delete on public.line_messages to service_role;
grant select on public."🌠BINARY_xXx_CHAT_HUB" to service_role;
grant select, insert, update, delete on public."🏴‍☠️SIRIUS_xXx_CRASH" to service_role;

grant usage, select on all sequences in schema public to service_role;
notify pgrst, 'reload schema';
commit;
