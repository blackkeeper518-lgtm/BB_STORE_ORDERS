-- ROOM2 · เพิ่มคอลัมน์เวลาให้โต๊ะหลักตาม n8n Time Contract
-- ผู้ใช้เป็นผู้รันเองใน Chat Supabase project ที่เว็บ/n8n ใช้ร่วมกัน
-- สคริปต์นี้เพิ่มเฉพาะคอลัมน์ที่ขาด ไม่ลบข้อมูล ไม่ลบตาราง และไม่เขียนทับค่าเดิม

begin;

-- Cust_Chat: คงฟิลด์เวลาฝั่งลูกค้าให้ครบตาม ROOM2
alter table public."Cust_Chat⭐BINARY_xXx_STAR"
  add column if not exists "time" timestamptz,
  add column if not exists time_th text,
  add column if not exists message_time_display text,
  add column if not exists customer_message_time_th text;

-- Pg_Chat: เติมฟิลด์เวลาฝั่งเพจที่ n8n ต้องส่งกลับมา
alter table public."Pg_Chat⭐BINARY_xXx_STAR"
  add column if not exists "time" timestamptz,
  add column if not exists time_th text,
  add column if not exists message_time_display text,
  add column if not exists page_message_time_th text;

commit;

-- ตรวจผลหลัง COMMIT: ต้องเห็นคอลัมน์เวลาในสองตาราง
select
  table_name,
  column_name,
  data_type
from information_schema.columns
where table_schema = 'public'
  and table_name in ('Cust_Chat⭐BINARY_xXx_STAR', 'Pg_Chat⭐BINARY_xXx_STAR')
  and column_name in ('time', 'time_th', 'message_time_display', 'customer_message_time_th', 'page_message_time_th')
order by table_name, ordinal_position;
