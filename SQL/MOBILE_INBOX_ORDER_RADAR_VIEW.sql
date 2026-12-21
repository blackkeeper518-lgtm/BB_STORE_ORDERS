-- MOBILE INBOX · ORDER RADAR
-- parcels เป็นแถวหลัก เพื่อลดการดึงออเดอร์ทั้งหมดจาก MULTIVERSE
-- จับคู่ข้อมูลออเดอร์ด้วยเบอร์โทร และ pickup_date > order_time_display
-- ไม่อ่าน Cust Chat และไม่อ่าน product_master

drop view if exists public.vw_mobile_inbox_order_radar;

create or replace view public.vw_mobile_inbox_order_radar
with (security_invoker = on) as
select
  -- 1) ข้อมูลพัสดุ: แถวหลักของวิว
  p.id as parcel_row_id,
  p.tracking_number,
  p.pickup_date,
  p.consignee,
  p.phone_number,
  p.cod_amount as parcel_cod_amount,
  p.address as parcel_address,
  p.parcel_status_emoji,
  p.facebook_tracking_status,
  p.facebook_tracking_sent_at,

  -- 2) ข้อมูลออเดอร์ที่จับคู่ได้จาก MULTIVERSE
  h.source_table,
  h.upsert_key,
  h.express_send_route,
  h.chat_link_key,
  h."threadId" as thread_id,
  h.customer_id,
  h.recipient_id,
  h.recipient_psid,
  h.customer_name,
  h.facebook_name,
  h.phone,
  h.extracted_phone,
  h.page_id,
  h.page_name,

  -- 3) ข้อมูลออเดอร์และเวลา
  h.order_date,
  h.order_time,
  h.order_time_display,
  h.order_number,
  h.order_number_display,
  h.cod_amount,
  h.expected_cod,

  -- 4) ข้อมูลสินค้าและการแพ็ก
  h.order_fibo_product,
  h.display_for_packer,
  h.manus_for_packer,
  h.final_order_qty,
  h.extracted_text_qty,
  h.qty_display_th,
  h.mapping_status,
  h.sku,
  h.master_sku,

  -- 5) ข้อมูลที่อยู่และขนส่ง
  h.address_fibo_selected_clean,
  h.final_address_for_bill,
  h.address_display_packer,
  h.district,
  h.amphoe,
  h.province,
  h.zipcode,
  h.shipping_carrier,

  -- 6) เส้นทางและการเปลี่ยนแปลงออเดอร์
  h.customer_change_summary,
  h.customer_quantity_previous,
  h.customer_quantity_current,

  -- 7) Telegram จาก MULTIVERSE โดยตรง
  h.telegram_message,
  h.telegram_copy_text,
  h.telegram_message_web,
  h.telegram_change_alert_web,
  h.telegram_change_alert,
  h.telegram_status,
  h.telegram_sent_at,
  h.delivery_status,
  h.sent_at,

  -- 8) ข้อความจาก MULTIVERSE โดยตรง
  h.customer_message_time_th,
  h.customer_message_text,
  h.page_message_time_th,
  h.page_message_text,

  -- 9) ฟิลด์สำรองที่หน้าเว็บใช้ร่วมกับการ์ดเลข
  null::text as facebook_tracking_message,
  null::text as drakside_tracking_message

from public.parcels p

left join lateral (
  select
    o.*
  from public."🌌MULTIVERSE_xXx_NEXUS" o
  where nullif(
    regexp_replace(
      coalesce(p.phone_number, ''),
      '[^0-9]',
      '',
      'g'
    ),
    ''
  ) is not null

    and nullif(
      regexp_replace(
        coalesce(p.phone_number, ''),
        '[^0-9]',
        '',
        'g'
      ),
      ''
    ) = any (
      array[
        nullif(
          regexp_replace(
            coalesce(o.phone, ''),
            '[^0-9]',
            '',
            'g'
          ),
          ''
        ),
        nullif(
          regexp_replace(
            coalesce(o.extracted_phone, ''),
            '[^0-9]',
            '',
            'g'
          ),
          ''
        )
      ]
    )

    and p.pickup_date > o.order_time_display

  order by
    o.order_time_display desc nulls last,
    o.upsert_key desc nulls last

  limit 1
) h on true

where nullif(btrim(p.tracking_number), '') is not null;

comment on view public.vw_mobile_inbox_order_radar is
  'Mobile Inbox ORDER RADAR: parcels are primary rows, enriched by MULTIVERSE phone match where pickup_date is after order_time_display.';

-- ตรวจผลหลังรัน
-- select
--   tracking_number,
--   phone_number,
--   pickup_date,
--   page_name,
--   order_number_display,
--   order_time_display,
--   customer_message_time_th,
--   customer_message_text,
--   page_message_time_th,
--   page_message_text
-- from public.vw_mobile_inbox_order_radar
-- order by pickup_date desc nulls last
-- limit 50;
