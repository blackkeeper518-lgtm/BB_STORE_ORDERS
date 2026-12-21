-- เพิ่ม 4 ฟิลด์จาก source tables เข้า 🌌MULTIVERSE_xXx_NEXUS
-- อ้างอิง gist: https://gist.github.com/blackkeeper518-lgtm/a10222b41303cf468b9be61d0640f85a
-- ไม่เพิ่ม join และไม่อ่าน Cust Chat เพิ่ม

-- 1) ใน SELECT ของ 🗝️HERMES_ARCHIVE มีฟิลด์ชุดนี้อยู่แล้ว:
-- o_1.customer_message_time_th,
-- o_1.customer_message_text,
-- o_1.page_message_time_th,
-- o_1.page_message_text

-- 2) ให้เพิ่มชุดเดียวกันใน SELECT ของ 🌀SINGULARITY_xXx_EXCHANGE
-- โดยวางต่อจาก recipient_id / recipient_psid และต้องเรียงเหมือนฝั่ง HERMES:

      o_1.customer_message_time_th,
      o_1.customer_message_text,
      o_1.page_message_time_th,
      o_1.page_message_text

-- 3) ใน SELECT ชั้นนอกของ MULTIVERSE ให้เพิ่มต่อจาก:
-- o.recipient_psid
-- แล้วใส่:

  o.customer_message_time_th,
  o.customer_message_text,
  o.page_message_time_th,
  o.page_message_text

-- สำคัญ:
-- คอลัมน์ทั้งสองฝั่งของ UNION ALL ต้องมีจำนวนและลำดับตรงกัน
-- ถ้า source 🌀SINGULARITY ไม่มีคอลัมน์ใดจริง ให้ใช้:
-- null::text as customer_message_time_th,
-- null::text as customer_message_text,
-- null::text as page_message_time_th,
-- null::text as page_message_text
-- แทนเฉพาะคอลัมน์ที่ไม่มีจริง

-- หลังแก้ ให้ตรวจ:
-- select
--   customer_message_time_th,
--   customer_message_text,
--   page_message_time_th,
--   page_message_text
-- from public."🌌MULTIVERSE_xXx_NEXUS"
-- order by customer_message_time_th desc nulls last
-- limit 20;
