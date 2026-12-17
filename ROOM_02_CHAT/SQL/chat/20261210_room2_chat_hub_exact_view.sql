-- ROOM2 · 🌌BB_CHAT#DARKSIDE
-- CHAT_HUB ใช้คอลัมน์ร่วมของโต๊ะหลัก และคงฟิลด์เวลาที่ n8n เตรียมจาก Facebook.
-- ไม่แก้ตาราง ไม่ลบข้อมูล และไม่สร้างเวลาใหม่จาก created_at หรือ ROOM3.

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
    customer_message_time_th,
    null::text as page_message_time_th,
    customer_message_text as preview
  from (
    select
      page_id,
      page_name,
      portal_key,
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
      customer_message_time_th,
      has_attachment,
      attachment_type,
      customer_message_text
    from public."Cust_Chat⭐BINARY_xXx_STAR"
    where occurred_at >= now() - interval '2 days'
    order by occurred_at desc nulls last, message_row_id desc nulls last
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
    null::text as customer_message_time_th,
    page_message_time_th,
    page_message_text as preview
  from (
    select
      page_id,
      page_name,
      portal_key,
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
      page_message_time_th,
      has_attachment,
      attachment_type,
      page_message_text
    from public."Pg_Chat⭐BINARY_xXx_STAR"
    where occurred_at >= now() - interval '2 days'
    order by occurred_at desc nulls last, message_row_id desc nulls last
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
