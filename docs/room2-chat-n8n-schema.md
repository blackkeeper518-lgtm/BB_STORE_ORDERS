# ROOM2 · `🌌BB_CHAT#DARKSIDE` · schema จาก n8n

เอกสารนี้ยึด payload จริงจาก workflow `🌌BB_CHAT#DARKSIDE` ของ ROOM2 ตาม output และ code ของ node `MASTER PURE PASS-THROUGH CHAT ENGINE V4.3` ไม่ใช่ schema ของ ROOM3 และไม่ดึงข้อมูลจาก Supabase บัญชีอื่นมาปน

## ตารางที่ใช้ใน ROOM2

| ตาราง | หน้าที่ |
|---|---|
| `Cust_Chat⭐BINARY_xXx_STAR` | แถวข้อความฝั่งลูกค้า และต้นทาง notification |
| `Pg_Chat⭐BINARY_xXx_STAR` | แถวข้อความฝั่งเพจ/ข้อความขาออก |

ทั้งสองตารางอยู่ใน CHAT Supabase ของ ROOM2 ซึ่งเป็นบัญชีแยกจาก ROOM3 · TRACKING/PARCEL

## ฟิลด์จาก output ของ n8n

| ลำดับ | ฟิลด์ | ชนิดข้อมูล | หน้าที่ |
|---:|---|---|---|
| 1 | `page_id` | text | รหัสเพจ |
| 2 | `page_name` | text | ชื่อเพจ |
| 3 | `portal_key` | text | คีย์พอร์ทัล/ดัชนีเพจ |
| 4 | `assigned_agent` | text | ผู้รับผิดชอบ |
| 5 | `assigned_hashtag` | text | hashtag ที่ผูกกับงาน |
| 6 | `threadId` | text | รหัสห้องตามชื่อฟิลด์จาก payload |
| 7 | `thread_id` | text | รหัสห้องสำหรับ query และ join |
| 8 | `customer_id` | text | รหัสลูกค้า |
| 9 | `customer_name` | text | ชื่อลูกค้า |
| 10 | `recipient_id` | text | รหัสผู้รับข้อความ |
| 11 | `recipient_name` | text | ชื่อผู้รับข้อความ |
| 12 | `facebook_name` | text | ชื่อที่แสดงจาก Facebook |
| 13 | `profile_picture_url` | text | URL รูปโปรไฟล์ |
| 14 | `message_id` | text | รหัสข้อความจาก Facebook |
| 15 | `dedupe_key` | text | คีย์กันข้อความซ้ำ |
| 16 | `chat_link_key` | text | คีย์กลางของห้องแชท |
| 17 | `parcel_status_emoji` | text | สถานะพัสดุแบบ emoji |
| 18 | `speaker` | text | ฝั่งของข้อความ เช่น `customer` หรือ `page` |
| 19 | `is_sent` | boolean | สถานะข้อความที่ส่งออก |
| 20 | `time` | timestamptz | เวลาเหตุการณ์แบบ ISO |
| 21 | `occurred_at` | timestamptz | เวลาเหตุการณ์หลักสำหรับเรียงข้อความ |
| 22 | `time_th` | text | เวลาไทยเต็มจาก n8n |
| 23 | `message_time_display` | text | เวลาสำหรับแสดงบนการ์ด |
| 24 | `has_attachment` | boolean | มีไฟล์แนบหรือไม่ |
| 25 | `attachment_type` | text | ประเภทไฟล์แนบ |
| 26 | `attachment_url` | text | URL ไฟล์แนบรายการแรก |
| 27 | `attachment_urls` | jsonb | URL ไฟล์แนบทั้งหมด |
| 28 | `attachments_raw` | jsonb | ข้อมูลไฟล์แนบดิบจาก Facebook |
| 29 | `sticker_url` | text | URL สติกเกอร์ |
| 30 | `shares_link` | text | ลิงก์ที่แชร์ในข้อความ |
| 31 | `send_facebook_route` | text | เส้นทางที่ใช้ส่ง Facebook |
| 32 | `is_24h_window_valid` | boolean | อยู่ในช่วงส่งมาตรฐาน 24 ชั่วโมงหรือไม่ |
| 33 | `is_within_24h` | boolean | อยู่ในช่วง 24 ชั่วโมงหรือไม่ |
| 34 | `can_send_standard` | boolean | ส่งแบบมาตรฐานได้หรือไม่ |
| 35 | `customer_chat_age_hours` | numeric/text | อายุแชทลูกค้าเป็นชั่วโมงตาม payload |
| 36 | `chat_age_hours` | numeric | อายุแชทที่ใช้คำนวณ |
| 37 | `messaging_tag_required` | text | tag ที่ต้องใช้เมื่อเกินช่วง 24 ชั่วโมง |
| 38 | `customer_message_text` | text | ข้อความฝั่งลูกค้า |
| 39 | `customer_message_time_th` | text | เวลาไทยของข้อความลูกค้า |
| 40 | `page_message_text` | text | ข้อความฝั่งเพจ |
| 41 | `page_message_time_th` | text | เวลาไทยของข้อความเพจ |
| 42 | `source_lane` | text | lane ต้นทาง เช่น `🌌BB_CHAT` |
| 43 | `sync_status` | text | สถานะการเตรียมบันทึก เช่น `READY_TO_SAVE` |
| 44 | `tracking_number` | text | เลขพัสดุที่ workflow พ่วงมากับแถวแชท |
| 45 | `facebook_tracking_message` | text | ข้อความติดตามพัสดุฝั่ง Facebook |
| 46 | `drakside_tracking_message` | text | ข้อความติดตามพัสดุของระบบ |
| 47 | `phone` | text | เบอร์โทรศัพท์ลูกค้า |

## การแยก lane ของข้อความ

n8n ใช้ payload โครงสร้างเดียวกัน แล้วแยกข้อความด้วย `speaker` และฟิลด์ข้อความเฉพาะฝั่ง:

| เงื่อนไข | ฟิลด์ข้อความ | ฟิลด์เวลาเฉพาะฝั่ง |
|---|---|---|
| `speaker === "customer"` | `customer_message_text` | `customer_message_time_th` |
| `speaker === "page"` | `page_message_text` | `page_message_time_th` |

`Cust_Chat⭐BINARY_xXx_STAR` เก็บ lane ลูกค้าและใช้เป็นต้นทาง notification ส่วน `Pg_Chat⭐BINARY_xXx_STAR` เก็บ lane เพจ/ขาออก ทั้งสองตารางอาจมีฟิลด์ประกอบจาก payload อยู่ด้วย แต่เว็บไม่ต้องตีความ `speaker` เพิ่ม

## กติกาเวลา ROOM2

n8n สร้างค่าเวลาจากเวลาของข้อความ Facebook แล้วส่งมาใน payload:

- เรียงข้อความด้วย `occurred_at`
- ใช้ `time` เป็น timestamp ISO ของเหตุการณ์
- แสดงเวลาไทยเต็มด้วย `time_th`
- แสดงเวลาบนการ์ดด้วย `message_time_display`
- ฝั่งลูกค้าใช้ `customer_message_time_th`
- ฝั่งเพจใช้ `page_message_time_th`

เว็บไม่สร้างเวลาใหม่จาก `created_at` และไม่ใช้เวลาใน ROOM3 มาแทนค่า ROOM2

## ขอบเขตข้อมูลพัสดุ

`tracking_number`, `facebook_tracking_message` และ `drakside_tracking_message` เป็น operational state ของ `chat_order_inbox_current` ไม่ใช่ฟิลด์ของวิว `🌠BINARY_xXx_CHAT_HUB` อีกต่อไป `phone` เป็นคีย์หลักสำหรับแมฟ tracking เข้ากับลูกค้า/ออเดอร์ ต้อง normalize เป็นตัวเลขก่อนบันทึก และไม่ใช้ `order_number`, preview หรือ `chat_link_key` แทน phone

Workflow อาจมีฟิลด์ tracking อยู่ใน payload ระหว่างทางได้ แต่ต้องส่ง `phone` มาด้วยเสมอเมื่อมี tracking และต้องตรงกับ phone ของ current order หลัง normalize ส่วน `chat_link_key` ใช้เขียน/merge เข้าการ์ดห้องเท่านั้น ห้ามนำฟิลด์เหล่านี้ไปสร้างหรือขยายแถวใน `CHAT_HUB`

### ประกาศสำหรับโฟร์ส่งเลข

Flow โฟร์ต้องทำตามลำดับนี้ทุกครั้ง:

```text
tracking payload + phone
  → normalize phone เป็นเลข 10 หลัก
  → phone match กับ current order เท่านั้น
  → ผ่านแล้วจึงใช้ chat_link_key ระบุห้อง
  → ส่งข้อความและบันทึกประวัติลง Pg_Chat
```

ถ้าไม่มี phone, phone ไม่ตรงกับ current order หรือชนได้มากกว่าหนึ่งรายการ ให้หยุดส่งและเข้า queue ตรวจสอบ ห้าม fallback ไปชนด้วย `order_number`, ข้อความ preview, tracking number หรือ `chat_link_key` เพียงอย่างเดียว

การแมฟกับโต๊ะเลขให้เรียก SQL RPC ฝั่ง Parcel:

```sql
select * from public.match_four_parcel_by_phone('090-920-6829');
```

RPC นี้คืน `matched`, `ambiguous` หรือ `not_found` และใช้ `phone_number` ที่ normalize แล้วใน `public.parcels` เท่านั้น หลังได้ผล `matched` แล้วจึงส่ง `tracking_number` ที่ SQL คืนมาเข้า `chat_order_inbox_current` โดย `chat_link_key` ยังใช้เฉพาะการเลือกห้อง ไม่ใช่ตัวแมฟเลข

ROOM2 อ่านจาก CHAT Supabase บัญชีของ ROOM2 เท่านั้น:

- `Cust_Chat⭐BINARY_xXx_STAR`
- `Pg_Chat⭐BINARY_xXx_STAR`

ROOM3 · TRACKING/PARCEL ใช้ Supabase คนละบัญชีและมี `parcels` เป็นแหล่งเลขพัสดุหลัก เอกสารนี้ไม่ได้เปลี่ยนเส้นทางดังกล่าว
