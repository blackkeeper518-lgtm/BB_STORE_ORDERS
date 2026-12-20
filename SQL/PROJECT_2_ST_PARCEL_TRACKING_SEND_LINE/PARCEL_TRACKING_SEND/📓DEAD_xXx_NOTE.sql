-- ================================================================
-- 📓DEAD_xXx_NOTE
-- รายการที่ถูกสกัดจากสายส่งเพื่อเก็บเป็นหลักฐาน
-- Marker ใช้จาก ECLIPSE / parcel data ใช้จาก parcels
-- ไม่ตรวจ 📌📣 ในข้อความธรรมดา
-- ================================================================

create or replace view public."📓DEAD_xXx_NOTE"
with (security_invoker = on) as
select
  ord.upsert_key,

  -- ============================================================
  -- PARCEL DATA จากโต๊ะ parcels โดยตรง
  -- ============================================================
  p.id as parcel_row_id,
  p.tracking_number,
  p.pickup_date,
  p.phone_number,
  p.cod_amount,
  p.address as parcel_address,
  p.parcel_status_emoji,
  p.facebook_tracking_status,
  p.facebook_tracking_sent_at,

  -- ============================================================
  -- ECLIPSE / CHAT DATA
  -- ============================================================
  ord.chat_link_key,
  ord.facebook_name,
  ord."threadId" as thread_id,
  ord.time_th,
  ord.customer_id,
  ord.recipient_id,
  ord.order_date,
  ord.order_time,
  ord.order_time_display,
  ord.page_id,
  ord.page_name,
  ord.order_number,
  ord.phone,
  ord.extracted_phone,
  ord.source_lane,
  ord.message_id,

  ord.customer_latest_message,
  ord.customer_message_time_th,
  ord.page_message_time_th,
  ord.page_message_text,

  ord.facebook_tracking_message,
  ord.drakside_tracking_message,

  -- ============================================================
  -- SYSTEM MARKER / LOCK
  -- ============================================================
  ord.tracking_message_marker,
  ord.pre_send_lock_status,

  case
    when p.parcel_status_emoji = '🔴'
      then 'RED_CUSTOMER_MESSAGE_AGE'
    when ord.tracking_message_marker in ('📌📣', '📣📌')
      then 'PRE_SEND_MARKER_FOUND'
    when ord.pre_send_lock_status in ('📌📣', '📣📌')
      then 'PRE_SEND_LOCK_FOUND'
    when p.facebook_tracking_status = '⚡SENT'
      then 'PARCEL_SENT'
    when ord.facebook_tracking_status = '⚡SENT'
      then 'FACEBOOK_SENT'
    when p.facebook_tracking_sent_at is not null
      then 'FACEBOOK_SENT_AT_FOUND'
    else 'DEAD_NOTE'
  end as dead_reason

from public."🌑ECLIPSE_xXx_PROTOCOL" ord
join public.parcels p
  on p.tracking_number = ord.tracking_number

where
  p.parcel_status_emoji = '🔴'
  or ord.tracking_message_marker in ('📌📣', '📣📌')
  or ord.pre_send_lock_status in ('📌📣', '📣📌')
  or p.facebook_tracking_status = '⚡SENT'
  or ord.facebook_tracking_status = '⚡SENT'
  or p.facebook_tracking_sent_at is not null;
