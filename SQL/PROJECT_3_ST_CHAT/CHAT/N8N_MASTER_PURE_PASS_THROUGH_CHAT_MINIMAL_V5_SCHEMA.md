# ROOM2 Minimal Chat Schema V5

เอกสารนี้เป็นข้อเสนอสำหรับการลดคอลัมน์ของ `Cust_Chat⭐BINARY_xXx_STAR` และ `Pg_Chat⭐BINARY_xXx_STAR` หลังจากทดสอบ Code node ใหม่แล้วเท่านั้น ห้ามลบคอลัมน์จริงก่อนแก้ `server/supabase.ts`, view `CHAT_HUB`, query ของ history และ workflow ที่อ้างคอลัมน์นั้นครบทุกจุด

## คอลัมน์ที่ Code node V5 ส่งออก

คอลัมน์แกนห้อง/ข้อความ:

- `page_id`
- `page_name`
- `portal_key`
- `thread_id`
- `customer_id`
- `customer_name`
- `recipient_id`
- `facebook_name`
- `profile_picture_url`
- `phone`
- `message_id`
- `dedupe_key`
- `chat_link_key`
- `speaker`
- `is_sent`
- `occurred_at`
- `message_time_display`

คอลัมน์ข้อความและสื่อ:

- `customer_message_text` เฉพาะแถวฝั่งลูกค้า
- `page_message_text` เฉพาะแถวฝั่งเพจ
- `has_attachment`
- `attachment_type`
- `attachment_url`
- `attachment_urls`
- `attachments_raw`

คอลัมน์ค้นหา/ติดตามที่ยังคงไว้:

- `tracking_number`
- `drakside_tracking_message`
- `parcel_status_emoji`

คอลัมน์สถานะ ingestion:

- `source_lane`
- `sync_status`

`message_row_id` ไม่ต้องส่งจาก n8n เพราะฐานข้อมูลเป็นผู้สร้าง identity เอง แต่ต้องคงไว้ในตาราง เพราะใช้เป็น tie-breaker และ cursor ของประวัติ

## คอลัมน์ที่ V5 ไม่ส่งแล้ว

- `assigned_agent`
- `assigned_hashtag`
- `"threadId"` (ซ้ำกับ `thread_id`)
- `recipient_name`
- `time` (ซ้ำกับ `occurred_at`)
- `time_th`
- `sticker_url` (รวมอยู่ใน `attachments_raw` และ `attachment_urls`)
- `shares_link` (รวมอยู่ใน `attachments_raw` และ `attachment_urls`)
- `send_facebook_route`
- `is_24h_window_valid`
- `is_within_24h`
- `can_send_standard`
- `customer_chat_age_hours`
- `chat_age_hours`
- `messaging_tag_required`
- `customer_message_time_th`
- `page_message_time_th`

## ข้อควรระวังก่อนลบจริง

1. ตาราง `Cust_Chat` ต้องมี `customer_message_text` และตาราง `Pg_Chat` ต้องมี `page_message_text` ถ้าเว็บยังอ่านข้อความจากสองคอลัมน์นี้อยู่ ถ้า schema ปัจจุบันไม่มี `customer_message_text` ห้ามใช้ V5 แบบตัดสินใจเอง ต้องเพิ่ม/ปรับ mapping ก่อน
2. ต้องคง `page_id`, `thread_id`, `occurred_at`, `message_row_id` และดัชนี `(page_id, thread_id, occurred_at desc)` ไว้เสมอ
3. ต้องคง `dedupe_key` และ unique/upsert contract เดิมไว้เพื่อกัน execution ซ้อนเขียนซ้ำ
4. `CHAT_HUB` ต้องเลือกเฉพาะคอลัมน์ที่ยังเหลือ และต้องคง cutoff 2 วันกับ hard cap 5000 ตามกติกา ROOM2
5. การส่งข้อความและ token ไม่ควรพึ่งคอลัมน์อายุแชทที่ Code node สร้างซ้ำ ให้คำนวณ/ตรวจจาก server และ token route ที่มีอยู่
6. ไฟล์ Code node นี้แก้เฉพาะการผลิตแถวข้อมูล ไม่ได้แก้ trigger ของ n8n การซ้อน execution ต้องตั้ง concurrency/queue แยกต่างหาก
