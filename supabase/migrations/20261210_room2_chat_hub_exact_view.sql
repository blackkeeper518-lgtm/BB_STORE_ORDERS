-- ROOM2 · 🌌BB_CHAT#DARKSIDE
-- Central room-card view: latest Cust row + latest Pg row, then latest per room.
-- This migration only creates the view; it does not alter either n8n-owned table.

begin;

drop view if exists public."🌠BINARY_xXx_CHAT_HUB";

create view public."🌠BINARY_xXx_CHAT_HUB"
with (security_invoker = false) as
with latest_cust as (
  select distinct on (page_id, thread_id)
    'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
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
    message_row_id,
    message_id,
    dedupe_key,
    chat_link_key,
    parcel_status_emoji,
    speaker,
    is_sent,
    time,
    occurred_at,
    time_th,
    message_time_display,
    has_attachment,
    attachment_type,
    customer_message_text as preview
  from (
    select *
    from public."Cust_Chat⭐BINARY_xXx_STAR"
    where occurred_at >= now() - interval '2 days'
    order by occurred_at desc nulls last
    limit 5000
  ) as cust_source
  where nullif(trim(page_id), '') is not null
    and nullif(trim(thread_id), '') is not null
  order by page_id, thread_id, occurred_at desc nulls last, message_row_id desc nulls last
),
latest_pg as (
  select distinct on (page_id, thread_id)
    'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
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
    message_row_id,
    message_id,
    dedupe_key,
    chat_link_key,
    parcel_status_emoji,
    speaker,
    is_sent,
    time,
    occurred_at,
    time_th,
    message_time_display,
    has_attachment,
    attachment_type,
    page_message_text as preview
  from (
    select *
    from public."Pg_Chat⭐BINARY_xXx_STAR"
    where occurred_at >= now() - interval '2 days'
    order by occurred_at desc nulls last
    limit 5000
  ) as pg_source
  where nullif(trim(page_id), '') is not null
    and nullif(trim(thread_id), '') is not null
  order by page_id, thread_id, occurred_at desc nulls last, message_row_id desc nulls last
),
both_sides as (
  select * from latest_cust
  union all
  select * from latest_pg
)
select distinct on (page_id, thread_id)
  *
from both_sides
order by
  page_id,
  thread_id,
  occurred_at desc nulls last,
  message_row_id desc nulls last,
  (source_table = 'Cust_Chat⭐BINARY_xXx_STAR') desc;

commit;
