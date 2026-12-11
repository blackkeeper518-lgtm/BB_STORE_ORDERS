-- ============================================================
-- ROOM 02 · FULL CHAT SINGLE-RUN BUNDLE
-- Source: FULL12-12-69.sql from origin/main
-- Includes: Cust/Pg chat, inbox_alerts, LINE, page registry,
-- CHAT_HUB, SIRIUS crash table, and order cutoff view.
--
-- Safe behavior:
--   * Does not drop chat tables or delete data.
--   * Uses IF NOT EXISTS for tables and indexes.
--   * Replaces only the two derived views and the page timestamp trigger.
--   * Run this file in the ROOM2 Chat Supabase project, not Production Order DB.
-- ============================================================

begin;

-- Dependency used by the page-token updated_at trigger in the source dump.
create or replace function public.touch_milky_way_token_page_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table if not exists public."Cust_Chat⭐BINARY_xXx_STAR" (
  message_row_id bigint generated always as identity not null,
  page_id text not null,
  page_name text null,
  portal_key text null,
  assigned_agent text null,
  assigned_hashtag text null,
  "threadId" text null,
  thread_id text not null,
  customer_id text null,
  customer_name text null,
  recipient_id text null,
  recipient_name text null,
  facebook_name text null,
  profile_picture_url text null,
  phone text null,
  message_id text null,
  dedupe_key text not null,
  chat_link_key text null,
  tracking_number text null,
  drakside_tracking_message text null,
  parcel_status_emoji text null,
  speaker text not null default 'customer'::text,
  is_sent boolean not null default false,
  "time" timestamp with time zone null,
  occurred_at timestamp with time zone not null,
  time_th text null,
  message_time_display text null,
  has_attachment boolean not null default false,
  attachment_type text null,
  attachment_url text null,
  attachment_urls jsonb not null default '[]'::jsonb,
  attachments_raw jsonb not null default '[]'::jsonb,
  sticker_url text null,
  shares_link text null,
  send_facebook_route text null,
  is_24h_window_valid boolean null,
  is_within_24h boolean null,
  can_send_standard boolean null,
  customer_chat_age_hours numeric null,
  chat_age_hours numeric null,
  messaging_tag_required text null,
  customer_message_text text null,
  customer_message_time_th text null,
  source_lane text null,
  sync_status text null,
  constraint "Cust_Chat⭐BINARY_xXx_STAR_pkey" primary key (message_row_id),
  constraint "Cust_Chat⭐BINARY_xXx_STAR_dedupe_key_key" unique (dedupe_key)
) TABLESPACE pg_default;

create index IF not exists idx_cust_chat_room_cursor on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (
  page_id,
  thread_id,
  occurred_at desc,
  message_row_id desc
) TABLESPACE pg_default;

create index IF not exists idx_cust_chat_recent on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (occurred_at desc, message_row_id desc) TABLESPACE pg_default;

create index IF not exists idx_cust_chat_message_id on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default
where
  (message_id is not null);

create index IF not exists idx_cust_chat_phone on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (phone) TABLESPACE pg_default
where
  (phone is not null);


  create table if not exists public."Pg_Chat⭐BINARY_xXx_STAR" (
  message_row_id bigint generated always as identity not null,
  page_id text not null,
  page_name text null,
  portal_key text null,
  assigned_agent text null,
  assigned_hashtag text null,
  "threadId" text null,
  thread_id text not null,
  customer_id text null,
  customer_name text null,
  recipient_id text null,
  recipient_name text null,
  facebook_name text null,
  profile_picture_url text null,
  phone text null,
  message_id text null,
  dedupe_key text not null,
  chat_link_key text null,
  tracking_number text null,
  drakside_tracking_message text null,
  parcel_status_emoji text null,
  speaker text not null default 'page'::text,
  is_sent boolean not null default true,
  "time" timestamp with time zone null,
  occurred_at timestamp with time zone not null,
  time_th text null,
  message_time_display text null,
  has_attachment boolean not null default false,
  attachment_type text null,
  attachment_url text null,
  attachment_urls jsonb not null default '[]'::jsonb,
  attachments_raw jsonb not null default '[]'::jsonb,
  sticker_url text null,
  shares_link text null,
  send_facebook_route text null,
  is_24h_window_valid boolean null,
  is_within_24h boolean null,
  can_send_standard boolean null,
  customer_chat_age_hours numeric null,
  chat_age_hours numeric null,
  messaging_tag_required text null,
  page_message_text text null,
  page_message_time_th text null,
  source_lane text null,
  sync_status text null,
  constraint "Pg_Chat⭐BINARY_xXx_STAR_pkey" primary key (message_row_id),
  constraint "Pg_Chat⭐BINARY_xXx_STAR_dedupe_key_key" unique (dedupe_key)
) TABLESPACE pg_default;

create index IF not exists idx_pg_chat_room_cursor on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (
  page_id,
  thread_id,
  occurred_at desc,
  message_row_id desc
) TABLESPACE pg_default;

create index IF not exists idx_pg_chat_recent on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (occurred_at desc, message_row_id desc) TABLESPACE pg_default;

create index IF not exists idx_pg_chat_message_id on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default
where
  (message_id is not null);

create index IF not exists idx_pg_chat_tracking on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (tracking_number) TABLESPACE pg_default
where
  (tracking_number is not null);

  create table if not exists public.inbox_alerts (
  alert_id bigint generated always as identity not null,
  dedupe_key text not null,
  alert_type text not null,
  page_id text not null,
  thread_id text not null,
  facebook_name text null,
  preview text null,
  order_number text null,
  occurred_at timestamp with time zone not null default now(),
  alert_time_display text null,
  constraint inbox_alerts_pkey primary key (alert_id),
  constraint inbox_alerts_dedupe_key_key unique (dedupe_key)
) TABLESPACE pg_default;

create index IF not exists idx_inbox_alerts_recent on public.inbox_alerts using btree (occurred_at desc, alert_id desc) TABLESPACE pg_default;

create index IF not exists idx_inbox_alerts_order_cutoff on public.inbox_alerts using btree (occurred_at, page_id, thread_id) TABLESPACE pg_default
where
  (alert_type = 'new_order'::text);

create index IF not exists idx_inbox_alerts_room_recent on public.inbox_alerts using btree (
  page_id,
  thread_id,
  occurred_at desc,
  alert_id desc
) TABLESPACE pg_default;

create index IF not exists idx_inbox_alerts_new_order on public.inbox_alerts using btree (occurred_at desc, alert_id desc) TABLESPACE pg_default
where
  (alert_type = 'new_order'::text);


  create table if not exists public.line_channels (
  id bigint generated by default as identity not null,
  channel_id text not null,
  channel_name text not null,
  oa_id text not null,
  channel_access_token text not null,
  channel_secret text null,
  is_active boolean not null default true,
  status text not null default 'ON'::text,
  status_web text not null default 'ON'::text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint line_channels_pkey primary key (id),
  constraint line_channels_channel_id_key unique (channel_id),
  constraint line_channels_oa_id_key unique (oa_id)
) TABLESPACE pg_default;


create table if not exists public.line_messages (
  id bigint generated by default as identity not null,
  channel text not null default 'line'::text,
  conversation_id text not null,
  event_id text not null,
  line_user_id text not null,
  line_message_id text null,
  message_type text null,
  message_text text null,
  reply_token text null,
  direction text not null default 'incoming'::text,
  is_read boolean not null default false,
  created_at timestamp with time zone not null default now(),
  source text null,
  destination text null,
  event_type text null,
  source_type text null,
  group_id text null,
  room_id text null,
  event_timestamp bigint null,
  raw_event jsonb null,
  display_name text null,
  profile_picture_url text null,
  message_id text null,
  oa_id text null,
  user_id text null,
  text text null,
  speaker text null,
  raw_payload jsonb null,
  is_message_event boolean null,
  webhook_event_id text null,
  content text null,
  customer_name text null,
  media_url text null,
  image_url text null,
  attachment_url text null,
  content_url text null,
  file_url text null,
  sticker_id text null,
  constraint line_messages_pkey primary key (id),
  constraint line_messages_event_id_key unique (event_id)
) TABLESPACE pg_default;

create index IF not exists line_messages_user_idx on public.line_messages using btree (line_user_id) TABLESPACE pg_default;

create index IF not exists line_messages_conversation_idx on public.line_messages using btree (conversation_id) TABLESPACE pg_default;

create index IF not exists line_messages_destination_idx on public.line_messages using btree (destination) TABLESPACE pg_default;

create index IF not exists line_messages_line_user_idx on public.line_messages using btree (line_user_id) TABLESPACE pg_default;

create unique INDEX IF not exists line_messages_event_id_uidx on public.line_messages using btree (event_id) TABLESPACE pg_default;

create index IF not exists line_messages_hub_recent on public.line_messages using btree (
  created_at desc,
  destination,
  conversation_id,
  line_user_id
) TABLESPACE pg_default;

create table if not exists public."🌈MILKY_WAY_xXx_TOKEN _PAGE" (
  page_id text not null,
  page_name text null,
  access_token text null,
  status text null,
  status_web text null,
  updated_at timestamp with time zone not null default now(),
  created_at timestamp with time zone not null default now(),
  constraint page_tokens_vault_pkey primary key (page_id)
) TABLESPACE pg_default;

drop trigger if exists milky_way_token_page_touch_updated_at on public."🌈MILKY_WAY_xXx_TOKEN _PAGE";

create trigger milky_way_token_page_touch_updated_at BEFORE
update on "🌈MILKY_WAY_xXx_TOKEN _PAGE" for EACH row
execute FUNCTION touch_milky_way_token_page_updated_at ();

drop view if exists public."🌠BINARY_xXx_CHAT_HUB";

create view public."🌠BINARY_xXx_CHAT_HUB"
with
  (security_invoker = false) as
with
  latest_cust as (
    select distinct
      on (
        "Cust_Chat⭐BINARY_xXx_STAR".page_id,
        "Cust_Chat⭐BINARY_xXx_STAR".thread_id
      ) 'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
      "Cust_Chat⭐BINARY_xXx_STAR".message_row_id,
      "Cust_Chat⭐BINARY_xXx_STAR".page_id,
      "Cust_Chat⭐BINARY_xXx_STAR".page_name,
      "Cust_Chat⭐BINARY_xXx_STAR".portal_key,
      "Cust_Chat⭐BINARY_xXx_STAR".assigned_agent,
      "Cust_Chat⭐BINARY_xXx_STAR".assigned_hashtag,
      "Cust_Chat⭐BINARY_xXx_STAR".thread_id,
      "Cust_Chat⭐BINARY_xXx_STAR".customer_id,
      "Cust_Chat⭐BINARY_xXx_STAR".customer_name,
      "Cust_Chat⭐BINARY_xXx_STAR".recipient_id,
      "Cust_Chat⭐BINARY_xXx_STAR".facebook_name,
      "Cust_Chat⭐BINARY_xXx_STAR".profile_picture_url,
      "Cust_Chat⭐BINARY_xXx_STAR".phone,
      "Cust_Chat⭐BINARY_xXx_STAR".message_id,
      "Cust_Chat⭐BINARY_xXx_STAR".dedupe_key,
      "Cust_Chat⭐BINARY_xXx_STAR".chat_link_key,
      "Cust_Chat⭐BINARY_xXx_STAR".tracking_number,
      "Cust_Chat⭐BINARY_xXx_STAR".drakside_tracking_message,
      "Cust_Chat⭐BINARY_xXx_STAR".parcel_status_emoji,
      "Cust_Chat⭐BINARY_xXx_STAR".speaker,
      "Cust_Chat⭐BINARY_xXx_STAR".is_sent,
      "Cust_Chat⭐BINARY_xXx_STAR"."time",
      "Cust_Chat⭐BINARY_xXx_STAR".occurred_at,
      "Cust_Chat⭐BINARY_xXx_STAR".time_th,
      "Cust_Chat⭐BINARY_xXx_STAR".message_time_display,
      "Cust_Chat⭐BINARY_xXx_STAR".has_attachment,
      "Cust_Chat⭐BINARY_xXx_STAR".attachment_type,
      "Cust_Chat⭐BINARY_xXx_STAR".send_facebook_route,
      "Cust_Chat⭐BINARY_xXx_STAR".is_24h_window_valid,
      "Cust_Chat⭐BINARY_xXx_STAR".messaging_tag_required,
      "Cust_Chat⭐BINARY_xXx_STAR".customer_message_text as preview
    from
      "Cust_Chat⭐BINARY_xXx_STAR"
    where
      "Cust_Chat⭐BINARY_xXx_STAR".occurred_at >= now() - interval '2 days'
    order by
      "Cust_Chat⭐BINARY_xXx_STAR".page_id,
      "Cust_Chat⭐BINARY_xXx_STAR".thread_id,
      "Cust_Chat⭐BINARY_xXx_STAR".occurred_at desc,
      "Cust_Chat⭐BINARY_xXx_STAR".message_row_id desc
  ),
  latest_pg as (
    select distinct
      on (
        "Pg_Chat⭐BINARY_xXx_STAR".page_id,
        "Pg_Chat⭐BINARY_xXx_STAR".thread_id
      ) 'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
      "Pg_Chat⭐BINARY_xXx_STAR".message_row_id,
      "Pg_Chat⭐BINARY_xXx_STAR".page_id,
      "Pg_Chat⭐BINARY_xXx_STAR".page_name,
      "Pg_Chat⭐BINARY_xXx_STAR".portal_key,
      "Pg_Chat⭐BINARY_xXx_STAR".assigned_agent,
      "Pg_Chat⭐BINARY_xXx_STAR".assigned_hashtag,
      "Pg_Chat⭐BINARY_xXx_STAR".thread_id,
      "Pg_Chat⭐BINARY_xXx_STAR".customer_id,
      "Pg_Chat⭐BINARY_xXx_STAR".customer_name,
      "Pg_Chat⭐BINARY_xXx_STAR".recipient_id,
      "Pg_Chat⭐BINARY_xXx_STAR".facebook_name,
      "Pg_Chat⭐BINARY_xXx_STAR".profile_picture_url,
      "Pg_Chat⭐BINARY_xXx_STAR".phone,
      "Pg_Chat⭐BINARY_xXx_STAR".message_id,
      "Pg_Chat⭐BINARY_xXx_STAR".dedupe_key,
      "Pg_Chat⭐BINARY_xXx_STAR".chat_link_key,
      "Pg_Chat⭐BINARY_xXx_STAR".tracking_number,
      "Pg_Chat⭐BINARY_xXx_STAR".drakside_tracking_message,
      "Pg_Chat⭐BINARY_xXx_STAR".parcel_status_emoji,
      "Pg_Chat⭐BINARY_xXx_STAR".speaker,
      "Pg_Chat⭐BINARY_xXx_STAR".is_sent,
      "Pg_Chat⭐BINARY_xXx_STAR"."time",
      "Pg_Chat⭐BINARY_xXx_STAR".occurred_at,
      "Pg_Chat⭐BINARY_xXx_STAR".time_th,
      "Pg_Chat⭐BINARY_xXx_STAR".message_time_display,
      "Pg_Chat⭐BINARY_xXx_STAR".has_attachment,
      "Pg_Chat⭐BINARY_xXx_STAR".attachment_type,
      "Pg_Chat⭐BINARY_xXx_STAR".send_facebook_route,
      "Pg_Chat⭐BINARY_xXx_STAR".is_24h_window_valid,
      "Pg_Chat⭐BINARY_xXx_STAR".messaging_tag_required,
      "Pg_Chat⭐BINARY_xXx_STAR".page_message_text as preview
    from
      "Pg_Chat⭐BINARY_xXx_STAR"
    where
      "Pg_Chat⭐BINARY_xXx_STAR".occurred_at >= now() - interval '2 days'
    order by
      "Pg_Chat⭐BINARY_xXx_STAR".page_id,
      "Pg_Chat⭐BINARY_xXx_STAR".thread_id,
      "Pg_Chat⭐BINARY_xXx_STAR".occurred_at desc,
      "Pg_Chat⭐BINARY_xXx_STAR".message_row_id desc
  ),
  both_sides as (
    select
      latest_cust.source_table,
      latest_cust.message_row_id,
      latest_cust.page_id,
      latest_cust.page_name,
      latest_cust.portal_key,
      latest_cust.assigned_agent,
      latest_cust.assigned_hashtag,
      latest_cust.thread_id,
      latest_cust.customer_id,
      latest_cust.customer_name,
      latest_cust.recipient_id,
      latest_cust.facebook_name,
      latest_cust.profile_picture_url,
      latest_cust.phone,
      latest_cust.message_id,
      latest_cust.dedupe_key,
      latest_cust.chat_link_key,
      latest_cust.tracking_number,
      latest_cust.drakside_tracking_message,
      latest_cust.parcel_status_emoji,
      latest_cust.speaker,
      latest_cust.is_sent,
      latest_cust."time",
      latest_cust.occurred_at,
      latest_cust.time_th,
      latest_cust.message_time_display,
      latest_cust.has_attachment,
      latest_cust.attachment_type,
      latest_cust.send_facebook_route,
      latest_cust.is_24h_window_valid,
      latest_cust.messaging_tag_required,
      latest_cust.preview
    from
      latest_cust
    union all
    select
      latest_pg.source_table,
      latest_pg.message_row_id,
      latest_pg.page_id,
      latest_pg.page_name,
      latest_pg.portal_key,
      latest_pg.assigned_agent,
      latest_pg.assigned_hashtag,
      latest_pg.thread_id,
      latest_pg.customer_id,
      latest_pg.customer_name,
      latest_pg.recipient_id,
      latest_pg.facebook_name,
      latest_pg.profile_picture_url,
      latest_pg.phone,
      latest_pg.message_id,
      latest_pg.dedupe_key,
      latest_pg.chat_link_key,
      latest_pg.tracking_number,
      latest_pg.drakside_tracking_message,
      latest_pg.parcel_status_emoji,
      latest_pg.speaker,
      latest_pg.is_sent,
      latest_pg."time",
      latest_pg.occurred_at,
      latest_pg.time_th,
      latest_pg.message_time_display,
      latest_pg.has_attachment,
      latest_pg.attachment_type,
      latest_pg.send_facebook_route,
      latest_pg.is_24h_window_valid,
      latest_pg.messaging_tag_required,
      latest_pg.preview
    from
      latest_pg
  )
select distinct
  on (page_id, thread_id) source_table,
  message_row_id,
  page_id,
  page_name,
  portal_key,
  assigned_agent,
  assigned_hashtag,
  thread_id,
  customer_id,
  customer_name,
  recipient_id,
  facebook_name,
  profile_picture_url,
  phone,
  message_id,
  dedupe_key,
  chat_link_key,
  tracking_number,
  drakside_tracking_message,
  parcel_status_emoji,
  speaker,
  is_sent,
  "time",
  occurred_at,
  time_th,
  message_time_display,
  has_attachment,
  attachment_type,
  send_facebook_route,
  is_24h_window_valid,
  messaging_tag_required,
  preview
from
  both_sides
order by
  page_id,
  thread_id,
  occurred_at desc,
  (source_table = 'Cust_Chat⭐BINARY_xXx_STAR'::text) desc,
  message_row_id desc;

-- Current 14:00 Bangkok business window for new-order rooms.
create or replace view public.v_order_rooms_current_cutoff
with (security_invoker = false) as
with bounds as (
  select
    case
      when extract(hour from (now() at time zone 'Asia/Bangkok')) < 14
        then ((date_trunc('day', now() at time zone 'Asia/Bangkok') - interval '1 day') + interval '14 hours') at time zone 'Asia/Bangkok'
      else (date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '14 hours') at time zone 'Asia/Bangkok'
    end as window_start,
    case
      when extract(hour from (now() at time zone 'Asia/Bangkok')) < 14
        then (date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '14 hours') at time zone 'Asia/Bangkok'
      else ((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '1 day') + interval '14 hours') at time zone 'Asia/Bangkok'
    end as window_end
)
select distinct
  a.page_id,
  a.thread_id,
  b.window_start,
  b.window_end
from public.inbox_alerts a
cross join bounds b
where a.alert_type = 'new_order'
  and a.occurred_at >= b.window_start
  and a.occurred_at < b.window_end;


create table if not exists public."🏴‍☠️SIRIUS_xXx_CRASH" (
  case_id text not null,
  branch text not null default ''::text,
  carrier_employee text not null default ''::text,
  area text not null default ''::text,
  updated_at timestamp with time zone not null default now(),
  constraint st_delivery_case_notes_pkey primary key (case_id)
) TABLESPACE pg_default;
-- Server-only access; n8n and the web server use service_role.
revoke all on public."🌈MILKY_WAY_xXx_TOKEN _PAGE" from anon, authenticated;
revoke all on public."Cust_Chat⭐BINARY_xXx_STAR" from anon, authenticated;
revoke all on public."Pg_Chat⭐BINARY_xXx_STAR" from anon, authenticated;
revoke all on public.inbox_alerts from anon, authenticated;
revoke all on public."🌠BINARY_xXx_CHAT_HUB" from anon, authenticated;
grant select, insert, update, delete on public."🌈MILKY_WAY_xXx_TOKEN _PAGE" to service_role;
grant select, insert, update, delete on public."Cust_Chat⭐BINARY_xXx_STAR" to service_role;
grant select, insert, update, delete on public."Pg_Chat⭐BINARY_xXx_STAR" to service_role;
grant select, insert, update on public.inbox_alerts to service_role;
grant select on public."🌠BINARY_xXx_CHAT_HUB" to service_role;
grant select on public.v_order_rooms_current_cutoff to service_role;

notify pgrst, 'reload schema';
commit;
