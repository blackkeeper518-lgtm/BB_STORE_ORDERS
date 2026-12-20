-- ============================================================================
-- 📦PARCEL_xXx_CONTROL
-- ROOM 3 · Parcel Control Center
-- parcels เป็นฐานหลัก จึงเห็นเลขที่ยังไม่แมปกับออเดอร์ได้จริง
-- ============================================================================

create or replace view public."📦PARCEL_xXx_CONTROL"
with (security_invoker = on) as
select
  p.id as parcel_row_id,
  p.tracking_number,
  p.pickup_date,
  p.phone_number,
  p.cod_amount,
  p.address as parcel_address,
  p.parcel_status_emoji,
  p.facebook_tracking_status,
  p.facebook_tracking_sent_at,
  p.page_id as parcel_page_id,
  p.page_name as parcel_page_name,

  case
    when r.upsert_key is null then 'PAGE_NOT_CONNECTED'
    else 'MATCHED'
  end as mapping_status,

  r.upsert_key,
  r.chat_link_key,
  r.facebook_name,
  r.thread_id,
  r.time_th,
  r.customer_id,
  r.order_date,
  r.order_time,
  r.order_time_display,
  r.page_id,
  r.page_name,
  r.order_number,
  r.phone,
  r.extracted_phone,
  r.recipient_id,
  r.source_lane,
  r.message_id,
  r.customer_latest_message,
  r.customer_message_time_th,
  r.page_message_time_th,
  r.facebook_tracking_message,
  r.drakside_tracking_message

from public.parcels p
left join lateral (
  select r.*
  from public."🦅ROGUE_xXx_SHIPPINGz" r
  where r.tracking_number = p.tracking_number
  order by r.parcel_row_id desc nulls last, r.upsert_key desc
  limit 1
) r on true;
