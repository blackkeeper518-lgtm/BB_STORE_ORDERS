-- ROOM2 · Four -> inbox/chat room tracking contract
-- Four writes the order and parcel fields directly. The app joins by chat_link_key
-- and falls back to page_id + thread_id.

begin;

-- These are harmless on databases where the preceding chat migration already ran.
alter table public."Cust_Chat⭐BINARY_xXx_STAR"
  add column if not exists message_row_id bigint,
  add column if not exists customer_message_text text;
alter table public."Pg_Chat⭐BINARY_xXx_STAR"
  add column if not exists message_row_id bigint,
  add column if not exists customer_message_text text,
  add column if not exists page_message_text text;

-- Event/bridge table: keep the existing alert fields and add the direct payload.
alter table public.inbox_alerts
  add column if not exists message_id text,
  add column if not exists phone text,
  add column if not exists order_number_display text,
  add column if not exists order_time text,
  add column if not exists order_time_display text,
  add column if not exists cod_amount numeric(12, 2),
  add column if not exists tracking_number text,
  add column if not exists drakside_tracking_message text,
  add column if not exists facebook_tracking_message text,
  add column if not exists parcel_status_emoji text,
  add column if not exists shipping_carrier text;

create index if not exists idx_inbox_alerts_chat_link_key
  on public.inbox_alerts (chat_link_key)
  where nullif(btrim(chat_link_key), '') is not null;

create index if not exists idx_inbox_alerts_tracking_room
  on public.inbox_alerts (page_id, thread_id, occurred_at desc, alert_id desc)
  where nullif(btrim(tracking_number), '') is not null
     or nullif(btrim(drakside_tracking_message), '') is not null;

-- Recreate the latest-room projection after the exact-view migration. The
-- source tables already contain the same direct fields; no UI-side lookup is
-- needed and chat history remains in the two append-only source tables.
drop view if exists public."🌠BINARY_xXx_CHAT_HUB";

create view public."🌠BINARY_xXx_CHAT_HUB"
with (security_invoker = true)
as
with source_rows as (
  select
    'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
    'customer'::text as speaker,
    c.page_id, c.page_name, c.portal_key, c.thread_id,
    c.customer_id, c.customer_name, c.recipient_id, c.facebook_name,
    c.profile_picture_url, c.message_row_id::text as message_row_id,
    c.message_id, c.dedupe_key, c.chat_link_key,
    c.parcel_status_emoji, c.is_sent, c.time, c.occurred_at,
    c.time_th, c.message_time_display, c.customer_message_time_th,
    null::text as page_message_time_th,
    coalesce(nullif(c.customer_message_text, ''), nullif(c.message_text, '')) as preview,
    c.has_attachment, c.attachment_type, c.phone,
    c.tracking_number, c.drakside_tracking_message, c.facebook_tracking_message,
    c.order_number, c.order_number_display, c.order_time, c.order_time_display,
    c.cod_amount, c.manus_for_packer, c.shipping_carrier
  from public."Cust_Chat⭐BINARY_xXx_STAR" c
  where coalesce(c.occurred_at, c.created_at) >= now() - interval '2 days'
    and nullif(trim(c.page_id), '') is not null
    and nullif(trim(c.thread_id), '') is not null

  union all

  select
    'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
    'page'::text as speaker,
    p.page_id, p.page_name, p.portal_key, p.thread_id,
    p.customer_id, p.customer_name, p.recipient_id, p.facebook_name,
    p.profile_picture_url, p.message_row_id::text as message_row_id,
    p.message_id, p.dedupe_key, p.chat_link_key,
    p.parcel_status_emoji, p.is_sent, p.time, p.occurred_at,
    p.time_th, p.message_time_display, null::text as customer_message_time_th,
    p.page_message_time_th,
    coalesce(nullif(p.page_message_text, ''), nullif(p.message_text, ''), nullif(p.customer_message_text, '')) as preview,
    p.has_attachment, p.attachment_type, p.phone,
    p.tracking_number, p.drakside_tracking_message, p.facebook_tracking_message,
    p.order_number, p.order_number_display, p.order_time, p.order_time_display,
    p.cod_amount, p.manus_for_packer, p.shipping_carrier
  from public."Pg_Chat⭐BINARY_xXx_STAR" p
  where coalesce(p.occurred_at, p.created_at) >= now() - interval '2 days'
    and nullif(trim(p.page_id), '') is not null
    and nullif(trim(p.thread_id), '') is not null
), latest_room_row as (
  select distinct on (page_id, thread_id) *
  from source_rows
  order by page_id, thread_id, occurred_at desc nulls last, message_row_id desc nulls last
)
select * from latest_room_row;

commit;

-- Four payload example:
-- insert/update inbox_alerts with message_id, facebook_name, phone,
-- chat_link_key, tracking_number, drakside_tracking_message,
-- parcel_status_emoji and the order fields in the same row.
