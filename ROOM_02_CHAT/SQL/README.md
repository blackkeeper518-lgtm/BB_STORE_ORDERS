# ROOM 2 — Chat & Mobile Stock SQL

โฟลเดอร์นี้รวบรวม SQL ที่เกี่ยวกับแอปแชทมือถือ Room 2 รวมฟีเจอร์สต๊อกและสินค้าขายดี ไฟล์ที่คัดลอกมาจาก `supabase/migrations/`, `sql/` และคลัง SQL เดิมยังคงอยู่ที่ต้นทางเพื่อให้เครื่องมือเดิมทำงานได้ ไฟล์ที่นี่จึงเป็นชุดจัดหมวดตามเจ้าของฟีเจอร์ ไม่ใช่คำสั่งให้รันทุกไฟล์ต่อกัน

## แชทมือถือ

ไฟล์ปัจจุบันอยู่ใน [`chat/`](./chat/):

- `ROOM2_CHAT_N8N_EXACT_SCHEMA.sql` — โครงสร้างตารางตาม payload ของ n8n สำหรับกรณีสร้างตารางใหม่; ไม่ได้แปลง schema ของตารางที่มีอยู่แล้ว
- `ROOM2_ADD_TIME_COLUMNS.sql` — เพิ่มฟิลด์เวลาที่ขาดในตารางแชท
- `20261210_room2_chat_hub_exact_view.sql` — นิยาม view `🌠BINARY_xXx_CHAT_HUB` แบบ Room 2
- `20261215_room2_chat_order_inbox_14_today.sql` — view ตรวจออเดอร์ในวันธุรกิจกรุงเทพฯ ช่วง `[14:00, วันถัดไป 14:00)` และ index ที่เกี่ยวข้อง
- `ROOM2_DROP_LEGACY_CHAT_SIGNAL_COLUMNS.sql` — ลบคอลัมน์สัญญาณเก่า; ตรวจ dependencies ก่อนรัน เพราะเป็นการ `DROP COLUMN`
- `20261206_bb_chat_product_highlights_sniper_key.sql` — ตั้งค่า product highlights; เป้าหมายเป็นฐาน Vault ตามคำอธิบายในไฟล์ ไม่ใช่ Chat DB

โฟลเดอร์ [`chat/historical/`](./chat/historical/) เก็บ SQL สร้าง Chat Hub รุ่นก่อนหน้าไว้เป็นประวัติ (`20261207_create_binary_chat_hub.sql` และ `20261207_binary_chat_hub_full_bundle.sql`) ทั้งสองไฟล์มีนิยาม Hub รุ่นเก่าและไม่ควรรันต่อกันหรือรันร่วมกับนิยามปัจจุบันโดยไม่ตรวจ contract ก่อน

## สต๊อกในแอปมือถือ Room 2

ไฟล์อยู่ใน [`stock/`](./stock/):

- `20261217_stock_auto_deduction.sql` — trigger/state สำหรับตัดและคืนสต๊อกจากเหตุการณ์ออเดอร์; เจ้าของฟีเจอร์คือ Room 2 แต่ฐานข้อมูลเป้าหมายยังเป็น ORDER Supabase ตาม dependency ในสคริปต์ และไม่มี backfill ออเดอร์ SENT ในอดีต
- `stock_best_sellers_live.sql` — สร้าง view อ่านอย่างเดียวสำหรับจัดอันดับสินค้าขายดี โดยอาศัย `stock_auto_deduction_state`; ให้ใช้ฐานเดียวกับตารางสถานะตัดสต๊อก
- `add_admin_availability.sql` — เพิ่ม override สถานะพร้อมขายบน `🛒product_master`; เป้าหมายเป็นฐาน ROOM 04 (Private Vault) ตาม dependency เดิม

การจัดเข้า Room 2 หมายถึงเจ้าของฟีเจอร์ในแอป ไม่ได้หมายความว่า SQL ทุกไฟล์ต้องรันบน Chat Supabase project เดียวกัน โปรดตรวจ target database ในหัวไฟล์ทุกครั้ง

## ข้อควรระวัง

- อย่ารันทั้งโฟลเดอร์แบบรวดเดียว: มีทั้งสคริปต์สร้างโครงสร้าง, ปรับ schema, ลบคอลัมน์, แทนที่ view และไฟล์ historical ที่เป็นทางเลือกคนละรุ่น
- `20261210_room2_chat_hub_exact_view.sql` อาจขัดกับ Hub แบบคอลัมน์กว้างใน `🌌BB_CHAT.sql`; backend คาดหวัง contract ตาม `server/supabase.ts` จึงควรเทียบกับ view ที่ deploy อยู่ก่อน
- `🌌BB_CHAT.sql` เป็น source snapshot เก่าและไม่ใช่ install bundle ที่ปลอดภัยสำหรับรันซ้ำ มีคำสั่ง/trigger ซ้ำและ dependency ที่ต้องตรวจสอบ
- ไฟล์ใน `supabase/migrations/` ยังคงเป็นแหล่ง migration ที่ใช้กับ Supabase CLI; สำเนาในโฟลเดอร์ Room มีไว้ให้หาและดูตามเจ้าของฟีเจอร์ได้ง่าย
- งานนี้จัดและตรวจไฟล์ใน repository เท่านั้น ไม่มีการรัน SQL หรือเปลี่ยน schema/data ใน Supabase
