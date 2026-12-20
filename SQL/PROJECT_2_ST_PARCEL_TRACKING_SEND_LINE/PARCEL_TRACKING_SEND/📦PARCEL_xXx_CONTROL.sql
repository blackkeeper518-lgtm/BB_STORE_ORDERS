-- ============================================================================
-- 📦PARCEL_xXx_CONTROL
-- ROOM 3 · Parcel Control Center
-- โต๊ะหลักเป็นฐาน: ออเดอร์ไม่หาย แม้ยังไม่มีเลขพัสดุมาแมป
-- ROGUE เป็นผลจับคู่ Parcel ที่ผ่าน logic tracking แล้ว
-- ============================================================================

create or replace view public."📦PARCEL_xXx_CONTROL"
with (security_invoker = on) as
select
  -- --------------------------------------------------------------------------
  -- ORDER / MAIN TABLE: ต้องแสดงครบทั้งรายการที่มีและยังไม่มี Parcel
  -- --------------------------------------------------------------------------
  h.upsert_key,
  h.chat_link_key,
  h.facebook_name,
  h."threadId" as thread_id,
  h.time_th,
  h.customer_id,
  h.order_date,
  h.order_time,
  h.order_time_display,
  h.page_id,
  h.page_name,
  h.order_number,
  h.phone,
  h.extracted_phone,
  h.recipient_id,
  h.source_lane,
  h.message_id,
  h.page_message_time_th,
  h.page_message_text,
  h.facebook_tracking_message,
  h.drakside_tracking_message,

  -- --------------------------------------------------------------------------
  -- MATCH RESULT: มาจาก ROGUE เมื่อมี Parcel คู่เท่านั้น
  -- --------------------------------------------------------------------------
  case
    when r.upsert_key is null then 'NOT_MAPPED'
    else 'MATCHED'
  end as mapping_status,

  r.parcel_row_id,
  r.tracking_number,
  r.pickup_date,
  r.phone_number,
  r.cod_amount,
  r.parcel_address,
  r.parcel_status_emoji,
  r.facebook_tracking_status,
  r.facebook_tracking_sent_at,

  -- คงชื่อคอลัมน์ให้หน้าเว็บอ่านได้เหมือนเดิม
  h.page_id as parcel_page_id,
  h.page_name as parcel_page_name,

  r.customer_latest_message,
  r.customer_message_time_th

from public."🌑ECLIPSE_xXx_PROTOCOL" h

left join lateral (
  select r.*
  from public."🦅ROGUE_xXx_SHIPPINGz" r
  where r.upsert_key = h.upsert_key
  order by r.parcel_row_id desc nulls last
  limit 1
) r on true

where
  h.upsert_key is not null
  and btrim(h.upsert_key) <> '';
