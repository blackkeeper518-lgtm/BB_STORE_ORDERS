-- VAGABOND v2 · CHAT PRE-SWITCH CASE VIEW
-- ================================================================================
-- รันใน Chat Supabase Project ที่มีโต๊ะ Cust_Chat, Pg_Chat
-- และ 🌓VAGABOND_xXx_DISMISS อยู่จริงเท่านั้น
--
-- หน้าที่:
--   อ่านข้อความจาก Cust/Pg Chat ก่อน Switch 1
--   คัดเฉพาะสัญญาณสินค้าหมด / ปิดงาน / ยกเลิก / สั่งแล้วไม่รับ
--   ไม่ join ข้าม Project และไม่ตัดสินแทน n8n
--
-- Contract หลักที่ส่งให้เว็บ:
--   customer_message_text       = ข้อความฝั่งลูกค้า
--   page_message_text           = ข้อความฝั่งเพจ
--   facebook_tracking_message   = ข้อความแจ้ง tracking ฝั่ง Facebook
--   drakside_tracking_message   = ข้อความแจ้ง tracking ฝั่งระบบ
--   message_text                = ข้อความที่ใช้คัดเคส
--   case_type                   = machine code สำหรับ filter
--   case_label                  = label ภาษาไทยสำหรับแสดงผล
--
-- หมายเหตุ:
--   status fields ใช้ to_jsonb เพื่อรองรับ source รุ่นที่มี/ไม่มี field เหล่านี้
--   ไม่อ้างคอลัมน์ status ตรง ๆ จึงไม่ทำให้ view พังเมื่อ source ยังเป็นรุ่นเก่า
-- ================================================================================

DROP VIEW IF EXISTS public."🌓VAGABOND_xXx_DISMISS";

CREATE VIEW public."🌓VAGABOND_xXx_DISMISS"
WITH (security_invoker = true) AS
WITH source_rows AS (
  SELECT
    'Cust_Chat⭐BINARY_xXx_STAR'::text AS source_table,
    m.id::text AS physical_id,
    NULLIF(m.message_row_id::text, '') AS message_row_id,
    m.chat_link_key,
    m.page_id,
    m.page_name,
    m.thread_id,
    m."threadId" AS thread_id_legacy,
    m.customer_id,
    m.customer_name,
    m.recipient_id,
    m.recipient_name,
    COALESCE(NULLIF(lower(trim(m.speaker)), ''), 'customer'::text) AS speaker_type,
    m.message_id,
    m.dedupe_key,
    m.occurred_at,
    m."time" AS message_time,
    m.created_at,
    NULLIF(m.customer_message_text, '') AS customer_message_text,
    NULL::text AS page_message_text,
    NULLIF(m.facebook_tracking_message, '') AS facebook_tracking_message,
    NULLIF(m.drakside_tracking_message, '') AS drakside_tracking_message,
    NULLIF(m.message_text, '') AS legacy_message_text,
    m.tracking_number,
    m.order_number,
    m.order_number_display,
    m.upsert_key,
    m.phone,
    m.shipping_carrier,
    NULLIF(to_jsonb(m)->>'area', '') AS area,
    NULLIF(to_jsonb(m)->>'branch', '') AS branch,
    NULLIF(to_jsonb(m)->>'carrier_employee', '') AS carrier_employee,
    NULLIF(to_jsonb(m)->>'facebook_tracking_status', '') AS facebook_tracking_status,
    NULLIF(to_jsonb(m)->>'delivery_status', '') AS delivery_status,
    NULLIF(to_jsonb(m)->>'telegram_status', '') AS telegram_status,
    NULLIF(to_jsonb(m)->>'telegram_sent_at', '') AS telegram_sent_at
  FROM public."Cust_Chat⭐BINARY_xXx_STAR" AS m

  UNION ALL

  SELECT
    'Pg_Chat⭐BINARY_xXx_STAR'::text AS source_table,
    m.id::text AS physical_id,
    NULLIF(m.message_row_id::text, '') AS message_row_id,
    m.chat_link_key,
    m.page_id,
    m.page_name,
    m.thread_id,
    m."threadId" AS thread_id_legacy,
    m.customer_id,
    m.customer_name,
    m.recipient_id,
    m.recipient_name,
    COALESCE(NULLIF(lower(trim(m.speaker)), ''), 'page'::text) AS speaker_type,
    m.message_id,
    m.dedupe_key,
    m.occurred_at,
    m."time" AS message_time,
    m.created_at,
    NULL::text AS customer_message_text,
    NULLIF(m.page_message_text, '') AS page_message_text,
    NULLIF(m.facebook_tracking_message, '') AS facebook_tracking_message,
    NULLIF(m.drakside_tracking_message, '') AS drakside_tracking_message,
    NULLIF(m.message_text, '') AS legacy_message_text,
    m.tracking_number,
    m.order_number,
    m.order_number_display,
    m.upsert_key,
    m.phone,
    m.shipping_carrier,
    NULLIF(to_jsonb(m)->>'area', '') AS area,
    NULLIF(to_jsonb(m)->>'branch', '') AS branch,
    NULLIF(to_jsonb(m)->>'carrier_employee', '') AS carrier_employee,
    NULLIF(to_jsonb(m)->>'facebook_tracking_status', '') AS facebook_tracking_status,
    NULLIF(to_jsonb(m)->>'delivery_status', '') AS delivery_status,
    NULLIF(to_jsonb(m)->>'telegram_status', '') AS telegram_status,
    NULLIF(to_jsonb(m)->>'telegram_sent_at', '') AS telegram_sent_at
  FROM public."Pg_Chat⭐BINARY_xXx_STAR" AS m
), normalized AS (
  SELECT
    source_rows.*,
    COALESCE(
      NULLIF(source_rows.customer_message_text, ''),
      NULLIF(source_rows.page_message_text, ''),
      NULLIF(source_rows.legacy_message_text, ''),
      ''
    ) AS message_text,
    regexp_replace(
      COALESCE(
        NULLIF(source_rows.customer_message_text, ''),
        NULLIF(source_rows.page_message_text, ''),
        NULLIF(source_rows.legacy_message_text, ''),
        ''
      ),
      '[[:space:]]+', '', 'g'
    ) AS normalized_message,
    COALESCE(source_rows.occurred_at, source_rows.message_time, source_rows.created_at) AS event_time,
    COALESCE(
      NULLIF(source_rows.message_row_id, ''),
      NULLIF(source_rows.message_id, ''),
      NULLIF(source_rows.dedupe_key, ''),
      NULLIF(source_rows.physical_id, ''),
      md5(concat_ws('|', source_rows.page_id, source_rows.thread_id, source_rows.legacy_message_text))
    ) AS source_message_key
  FROM source_rows
), cases AS (
  SELECT
    md5(concat_ws('|', normalized.source_table, normalized.source_message_key, normalized.page_id, normalized.thread_id, normalized.event_time::text, normalized.message_text)) AS case_id,
    normalized.*
  FROM normalized
  WHERE normalized.normalized_message LIKE '%สินค้าหมด%'
     OR normalized.normalized_message LIKE '%ของหมด%'
     OR normalized.normalized_message LIKE '%หมดสต๊อก%'
     OR normalized.normalized_message LIKE '%ไม่มีสินค้า%'
     OR normalized.normalized_message LIKE '%สินค้าไม่พอ%'
     OR normalized.normalized_message LIKE '%หมดค่ะ%'
     OR normalized.normalized_message LIKE '%หมดคะ%'
     OR normalized.normalized_message LIKE '%หมดครับ%'
     OR normalized.normalized_message LIKE '%หมดจ้า%'
     OR normalized.normalized_message LIKE '%หมดแล้ว%'
     OR normalized.normalized_message ~* 'out[_ -]?of[_ -]?stock'
     OR normalized.normalized_message LIKE '%ปิดงาน%'
     OR normalized.normalized_message LIKE '%ยกเลิก%'
     OR normalized.normalized_message LIKE '%ไม่เอาแล้ว%'
     OR normalized.normalized_message ~ 'สั่ง.{0,16}แล้วไม่รับ'
)
SELECT
  cases.case_id AS id,
  cases.case_id,
  cases.source_table,
  cases.source_message_key,
  cases.message_row_id,
  cases.message_id,
  cases.dedupe_key,
  cases.chat_link_key,
  cases.page_id,
  cases.page_name,
  cases.thread_id,
  cases.thread_id AS conversation_key,
  cases.thread_id_legacy,
  cases.customer_id,
  cases.customer_name,
  cases.recipient_id,
  cases.recipient_name,
  cases.speaker_type,
  cases.event_time AS occurred_at,
  cases.created_at,
  cases.customer_message_text,
  cases.page_message_text,
  cases.facebook_tracking_message,
  cases.drakside_tracking_message,
  cases.message_text,
  cases.tracking_number,
  cases.order_number,
  cases.order_number_display,
  cases.upsert_key,
  cases.phone,
  cases.shipping_carrier,
  cases.area,
  cases.branch,
  cases.carrier_employee,
  cases.facebook_tracking_status,
  cases.delivery_status,
  cases.telegram_status,
  cases.telegram_sent_at,
  CASE
    WHEN cases.normalized_message LIKE '%สินค้าหมด%'
      OR cases.normalized_message LIKE '%ของหมด%'
      OR cases.normalized_message LIKE '%หมดสต๊อก%'
      OR cases.normalized_message LIKE '%ไม่มีสินค้า%'
      OR cases.normalized_message LIKE '%สินค้าไม่พอ%'
      OR cases.normalized_message LIKE '%หมดค่ะ%'
      OR cases.normalized_message LIKE '%หมดคะ%'
      OR cases.normalized_message LIKE '%หมดครับ%'
      OR cases.normalized_message LIKE '%หมดจ้า%'
      OR cases.normalized_message LIKE '%หมดแล้ว%'
      OR cases.normalized_message ~* 'out[_ -]?of[_ -]?stock' THEN 'out_of_stock'
    WHEN cases.normalized_message LIKE '%ปิดงาน%' THEN 'close_job'
    WHEN cases.normalized_message LIKE '%ยกเลิก%'
      OR cases.normalized_message LIKE '%ไม่เอาแล้ว%' THEN 'cancel'
    WHEN cases.normalized_message ~ 'สั่ง.{0,16}แล้วไม่รับ' THEN 'refusal'
    ELSE 'other'
  END AS case_type,
  CASE
    WHEN cases.normalized_message LIKE '%สินค้าหมด%'
      OR cases.normalized_message LIKE '%ของหมด%'
      OR cases.normalized_message LIKE '%หมดสต๊อก%'
      OR cases.normalized_message LIKE '%ไม่มีสินค้า%'
      OR cases.normalized_message LIKE '%สินค้าไม่พอ%'
      OR cases.normalized_message LIKE '%หมดค่ะ%'
      OR cases.normalized_message LIKE '%หมดคะ%'
      OR cases.normalized_message LIKE '%หมดครับ%'
      OR cases.normalized_message LIKE '%หมดจ้า%'
      OR cases.normalized_message LIKE '%หมดแล้ว%'
      OR cases.normalized_message ~* 'out[_ -]?of[_ -]?stock' THEN 'สินค้าหมด / สต๊อกไม่พอ'
    WHEN cases.normalized_message LIKE '%ปิดงาน%' THEN 'ปิดงาน'
    WHEN cases.normalized_message LIKE '%ยกเลิก%'
      OR cases.normalized_message LIKE '%ไม่เอาแล้ว%' THEN 'ยกเลิก / ไม่เอาแล้ว'
    WHEN cases.normalized_message ~ 'สั่ง.{0,16}แล้วไม่รับ' THEN 'สั่งแล้วไม่รับ'
    ELSE 'ไม่ระบุประเภท'
  END AS case_label
FROM cases;

COMMENT ON VIEW public."🌓VAGABOND_xXx_DISMISS" IS
'VAGABOND v2: pre-Switch chat case signals. Raw message fields stay visible; case_type is a stable machine code and case_label is display text. Read-only view; no cross-project joins.';

-- DROP VIEW / CREATE VIEW จะล้าง privilege ของ view เดิม
-- จึงต้อง grant หลังสร้าง view ทุกครั้ง
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT ON TABLE
  public."Cust_Chat⭐BINARY_xXx_STAR",
  public."Pg_Chat⭐BINARY_xXx_STAR",
  public."🌓VAGABOND_xXx_DISMISS"
TO service_role;
