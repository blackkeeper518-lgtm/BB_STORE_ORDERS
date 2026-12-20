-- ================================================================
-- 🦅ROGUE_xXx_SHIPPINGz
-- ECLIPSE + PARCEL MATCH + LATEST CUSTOMER/PAGE CHAT
-- Rule: 1 upsert_key = 1 order = 1 parcel row
-- ================================================================

create or replace view public."🦅ROGUE_xXx_SHIPPINGz"
with (security_invoker = on) as
select distinct on (h.upsert_key)

  -- ============================================================
  -- PARCEL DATA FIRST
  -- Source of truth for tracking and COD
  -- ============================================================
  h.upsert_key,
  parcel_match.parcel_row_id,

  parcel_match.tracking_number,
  parcel_match.pickup_date,
  parcel_match.phone_number,
  parcel_match.cod_amount,
  parcel_match.parcel_address,
  parcel_match.parcel_status_emoji,
  parcel_match.facebook_tracking_status,
  parcel_match.facebook_tracking_sent_at,

  -- ============================================================
  -- ORDER / CHAT IDENTITY
  -- ============================================================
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

  -- Facebook recipient identity
  h.recipient_id,

  h.source_lane,

  -- ============================================================
  -- MESSAGE IDENTITY
  -- ECLIPSE เป็น source ฝั่งเพจหลัก
  -- จึงต้องรักษา message_id จาก ECLIPSE ไว้ก่อน
  -- ============================================================
  h.message_id,

  -- ============================================================
  -- CUSTOMER LATEST MESSAGE
  -- ============================================================
  customer_latest.customer_latest_message,
  customer_latest.customer_message_time_th,

  -- ข้อความและเวลาเพจจาก ECLIPSE โดยตรง
  h.page_message_time_th,
  h.page_message_text,

  -- ข้อความถูกสร้างและบันทึกไว้ใน ECLIPSE แล้ว
  h.facebook_tracking_message,
  h.drakside_tracking_message

from public."🌑ECLIPSE_xXx_PROTOCOL" h




-- ================================================================
-- PARCEL MATCH
-- จับเบอร์ phone/extracted_phone และเลือก parcel เพียง 1 แถว
-- ================================================================

left join lateral (
  select
    p.id as parcel_row_id,
    p.tracking_number,
    p.pickup_date,
    p.phone_number,
    p.address as parcel_address,
    p.cod_amount,
    p.parcel_status_emoji,
    p.facebook_tracking_status,
    p.facebook_tracking_sent_at

  from public.parcels p

  where
    regexp_replace(
      coalesce(p.phone_number, ''),
      '[^0-9]',
      '',
      'g'
    ) in (
      regexp_replace(
        coalesce(h.phone, ''),
        '[^0-9]',
        '',
        'g'
      ),
      regexp_replace(
        coalesce(h.extracted_phone, ''),
        '[^0-9]',
        '',
        'g'
      )
    )

    and (
      nullif(btrim(p.pickup_date), '')::timestamp without time zone
      at time zone 'Asia/Bangkok'
    ) >= h.order_time

    and (
      nullif(btrim(p.pickup_date), '')::timestamp without time zone
      at time zone 'Asia/Bangkok'
    ) >= now() - interval '2 days'

  order by
    nullif(
      btrim(p.pickup_date), ''
    )::timestamp without time zone desc nulls last,
    p.id desc

  limit 1
) parcel_match on true


-- ================================================================
-- CUSTOMER LATEST MESSAGE
-- ใช้ chat_link_key + thread_id + page_id
-- เลือก occurred_at ล่าสุด และใช้ id เป็น tie-breaker
-- ================================================================

left join lateral (
  select
    c.message_id,

    nullif(
      btrim(c.customer_message_text),
      ''
    ) as customer_latest_message,

    c.customer_message_time_th,

    c.occurred_at,
    c.message_row_id

  from public."Cust_Chat⭐BINARY_xXx_STAR" c

  where
    c.chat_link_key = h.chat_link_key
    and c.page_id = h.page_id
    and c.thread_id = h."threadId"
    and c.speaker = 'customer'

    and nullif(
      btrim(c.customer_message_text),
      ''
    ) is not null

  order by
    c.occurred_at desc nulls last,
    c.message_row_id desc

  limit 1
) customer_latest on true


-- ================================================================
-- FINAL FILTER
-- ================================================================

where
  h.upsert_key is not null
  and btrim(h.upsert_key) <> ''

  and h.order_time_display is not null
  and h.order_time_display ~
    '^\d{1,2}/\d{1,2}/\d{2,4}\s+\d{1,2}:\d{2}:\d{2}$'

  and parcel_match.tracking_number is not null


-- ================================================================
-- ONE ORDER = ONE ROW
-- ================================================================

order by
  h.upsert_key,
  parcel_match.pickup_date desc nulls last,
  parcel_match.parcel_row_id desc;
