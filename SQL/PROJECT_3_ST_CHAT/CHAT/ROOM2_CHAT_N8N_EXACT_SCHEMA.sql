-- ROOM2 · 🌌BB_CHAT#DARKSIDE
-- Exact payload schema from MASTER PURE PASS-THROUGH CHAT ENGINE V4.3.
-- This is a fresh-table definition. It does not drop or alter existing tables.
-- Both lanes keep the same payload shape; the populated message field is selected by speaker.

create table if not exists public."Cust_Chat⭐BINARY_xXx_STAR" (
  page_id text,
  page_name text,
  portal_key text,
  assigned_agent text,
  assigned_hashtag text,
  "threadId" text,
  thread_id text,
  customer_id text,
  customer_name text,
  recipient_id text,
  recipient_name text,
  facebook_name text,
  profile_picture_url text,
  message_id text,
  dedupe_key text,
  chat_link_key text,
  parcel_status_emoji text,
  speaker text,
  is_sent boolean,
  "time" timestamptz,
  occurred_at timestamptz,
  time_th text,
  message_time_display text,
  has_attachment boolean,
  attachment_type text,
  attachment_url text,
  attachment_urls jsonb,
  attachments_raw jsonb,
  sticker_url text,
  shares_link text,
  send_facebook_route text,
  is_24h_window_valid boolean,
  is_within_24h boolean,
  can_send_standard boolean,
  customer_chat_age_hours numeric,
  chat_age_hours numeric,
  messaging_tag_required text,
  customer_message_text text,
  customer_message_time_th text,
  page_message_text text,
  page_message_time_th text,
  source_lane text,
  sync_status text,
  tracking_number text,
  facebook_tracking_message text,
  drakside_tracking_message text,
  phone text
);

create table if not exists public."Pg_Chat⭐BINARY_xXx_STAR" (
  page_id text,
  page_name text,
  portal_key text,
  assigned_agent text,
  assigned_hashtag text,
  "threadId" text,
  thread_id text,
  customer_id text,
  customer_name text,
  recipient_id text,
  recipient_name text,
  facebook_name text,
  profile_picture_url text,
  message_id text,
  dedupe_key text,
  chat_link_key text,
  parcel_status_emoji text,
  speaker text,
  is_sent boolean,
  "time" timestamptz,
  occurred_at timestamptz,
  time_th text,
  message_time_display text,
  has_attachment boolean,
  attachment_type text,
  attachment_url text,
  attachment_urls jsonb,
  attachments_raw jsonb,
  sticker_url text,
  shares_link text,
  send_facebook_route text,
  is_24h_window_valid boolean,
  is_within_24h boolean,
  can_send_standard boolean,
  customer_chat_age_hours numeric,
  chat_age_hours numeric,
  messaging_tag_required text,
  customer_message_text text,
  customer_message_time_th text,
  page_message_text text,
  page_message_time_th text,
  source_lane text,
  sync_status text,
  tracking_number text,
  facebook_tracking_message text,
  drakside_tracking_message text,
  phone text
);

create index if not exists "ix_cust_chat_room2_thread_time"
  on public."Cust_Chat⭐BINARY_xXx_STAR" (page_id, thread_id, occurred_at desc);

create index if not exists "ix_pg_chat_room2_thread_time"
  on public."Pg_Chat⭐BINARY_xXx_STAR" (page_id, thread_id, occurred_at desc);

create index if not exists "ix_cust_chat_room2_message_id"
  on public."Cust_Chat⭐BINARY_xXx_STAR" (message_id);

create index if not exists "ix_pg_chat_room2_message_id"
  on public."Pg_Chat⭐BINARY_xXx_STAR" (message_id);

create index if not exists "ix_cust_chat_room2_dedupe_key"
  on public."Cust_Chat⭐BINARY_xXx_STAR" (dedupe_key);

create index if not exists "ix_pg_chat_room2_dedupe_key"
  on public."Pg_Chat⭐BINARY_xXx_STAR" (dedupe_key);
