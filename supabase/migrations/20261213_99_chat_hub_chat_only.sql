-- ============================================================================
-- ROOM 02 · CHAT HUB · CHAT-ONLY VIEW
--
-- รันใน Chat Supabase Project เท่านั้น
--
-- เป้าหมาย:
--   1) ให้ 🌠BINARY_xXx_CHAT_HUB เป็นดัชนีห้องแชทเท่านั้น
--   2) ไม่เลือก order/tracking/parcel fields เข้า view กลาง
--   3) ใช้ occurred_at จากข้อความ Facebook เป็นเวลาเรียงห้อง
--   4) ให้ order/tracking อยู่ที่ chat_order_inbox_current แยกต่างหาก
--   5) ไม่สร้างเวลาใหม่จาก created_at และไม่อ่านเวลา ROOM 03
--
-- หมายเหตุ:
--   Migration นี้ไม่ลบคอลัมน์จาก Cust_Chat หรือ Pg_Chat เพราะสองตารางนั้น
--   เป็น append-only message history และอาจรับ payload จาก n8n ตาม contract เดิม
--   การตัดฟิลด์ทำเฉพาะ projection ของ CHAT_HUB เท่านั้น
-- ============================================================================

begin;

drop view if exists public."🌠BINARY_xXx_CHAT_HUB";

create view public."🌠BINARY_xXx_CHAT_HUB"
with (security_invoker = true)
as
with source_rows as (
  select
    'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
    'customer'::text as speaker,
    c.page_id,
    c.page_name,
    c.portal_key,
    c.thread_id,
    c.customer_id,
    c.customer_name,
    c.recipient_id,
    c.facebook_name,
    c.profile_picture_url,
    c.message_row_id::text as message_row_id,
    c.message_id,
    c.dedupe_key,
    c.chat_link_key,
    c.is_sent,
    c.time,
    c.occurred_at,
    c.time_th,
    c.message_time_display,
    c.customer_message_time_th,
    null::text as page_message_time_th,
    coalesce(nullif(c.customer_message_text, ''), nullif(c.message_text, '')) as preview,
    c.has_attachment,
    c.attachment_type
  from public."Cust_Chat⭐BINARY_xXx_STAR" c
  where c.occurred_at >= now() - interval '2 days'
    and nullif(trim(c.page_id::text), '') is not null
    and nullif(trim(c.thread_id::text), '') is not null

  union all

  select
    'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
    'page'::text as speaker,
    p.page_id,
    p.page_name,
    p.portal_key,
    p.thread_id,
    p.customer_id,
    p.customer_name,
    p.recipient_id,
    p.facebook_name,
    p.profile_picture_url,
    p.message_row_id::text as message_row_id,
    p.message_id,
    p.dedupe_key,
    p.chat_link_key,
    p.is_sent,
    p.time,
    p.occurred_at,
    p.time_th,
    p.message_time_display,
    null::text as customer_message_time_th,
    p.page_message_time_th,
    coalesce(
      nullif(p.page_message_text, ''),
      nullif(p.message_text, ''),
      nullif(p.customer_message_text, '')
    ) as preview,
    p.has_attachment,
    p.attachment_type
  from public."Pg_Chat⭐BINARY_xXx_STAR" p
  where p.occurred_at >= now() - interval '2 days'
    and nullif(trim(p.page_id::text), '') is not null
    and nullif(trim(p.thread_id::text), '') is not null
), latest_room_row as (
  select distinct on (page_id, thread_id)
    source_table,
    speaker,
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
    is_sent,
    time,
    occurred_at,
    time_th,
    message_time_display,
    customer_message_time_th,
    page_message_time_th,
    preview,
    has_attachment,
    attachment_type
  from source_rows
  order by page_id, thread_id, occurred_at desc nulls last, message_row_id desc nulls last
)
select *
from latest_room_row;

commit;

-- ตรวจ schema หลังรัน:
-- select column_name
-- from information_schema.columns
-- where table_schema = 'public'
--   and table_name = '🌠BINARY_xXx_CHAT_HUB'
-- order by ordinal_position;
--
-- ตรวจว่ามีเพียงหนึ่งแถวต่อห้อง:
-- select page_id, thread_id, count(*)
-- from public."🌠BINARY_xXx_CHAT_HUB"
-- group by page_id, thread_id
-- having count(*) > 1;
--
-- ตรวจว่า view ไม่มี order/tracking/parcel fields:
-- select * from public."🌠BINARY_xXx_CHAT_HUB" limit 1;
