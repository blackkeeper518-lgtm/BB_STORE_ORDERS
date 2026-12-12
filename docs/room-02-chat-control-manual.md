# ROOM 02 · CHAT CONTROL

> อ่านประวัติแชทจาก Chat Project และดันการ์ดห้องแบบ 1 ห้องต่อ 1 การ์ด

## 1. ขอบเขตของ ROOM 02

ROOM 02 รับผิดชอบการอ่านแชทลูกค้าและเพจจาก Chat Supabase Project เท่านั้น ห้องนี้แสดงรายการห้องแชท เปิดประวัติเต็มของห้อง และแสดงข้อความล่าสุดของแต่ละฝั่งโดยไม่ทับข้อความเดิม

ROOM 02 ไม่ใช้ Order Project, Parcel Project หรือ Private Vault เป็นแหล่งข้อความแชท และไม่ใช้ข้อมูลจาก ROOM 03 มาแทนเวลา ข้อความ หรือ sender ของ ROOM 02

ข้อมูลออเดอร์และ tracking ที่จับคู่กับการ์ดห้องอ่านได้เฉพาะในฐานะข้อมูลเสริมของห้องเดียวกัน โดย `chat_link_key` ใช้ชี้การ์ด/ห้องเท่านั้น ส่วนการแมฟเลขพัสดุเข้ากับลูกค้าและออเดอร์ต้องใช้ `phone` ที่ normalize แล้วเป็นคีย์หลัก ห้ามใช้เลขออเดอร์ ข้อความ preview หรือ room key แทนเบอร์

## 2. แหล่งข้อมูลตามหน้าที่

| แหล่งข้อมูล | หน้าที่ | ใช้ทำอะไร |
| --- | --- | --- |
| `🌠BINARY_xXx_CHAT_HUB` | snapshot รายการห้อง | ดันการ์ดห้องและเลือกห้อง โดยไม่มีฟิลด์ order/tracking/parcel |
| `Cust_Chat⭐BINARY_xXx_STAR` | ข้อความฝั่งลูกค้า | อ่าน full history และ latest customer message |
| `Pg_Chat⭐BINARY_xXx_STAR` | ข้อความฝั่งเพจ | อ่าน full history และ latest page message |
| `chat_order_inbox_current` | current order/tracking ต่อห้อง | enrich การ์ด, นับออเดอร์, อ่านข้อความจ่อเลข |
| notification/inbox alerts | กระดิ่งและ cursor | แจ้งเตือนเท่านั้น ไม่ใช่ source ของการ์ดห้องหรือ order count |

`CHAT_HUB` เป็น source เดียวของการ์ดแท็บหลัก จำนวนห้อง การเรียงห้องพื้นฐาน และการเปิดห้อง วิวนี้มีเฉพาะข้อมูล identity, sender, message และเวลาแชท ห้ามเพิ่มฟิลด์ order/tracking/parcel ลงในวิว เพราะการเปลี่ยนเลขพัสดุจะทำให้ snapshot และตัวนับห้องแกว่ง

หากมี current order/tracking แต่ไม่มีแถวใน `CHAT_HUB` ระบบจะอัปเดตข้อมูลเงียบ ๆ แล้วไม่สร้างการ์ดใหม่ ข้อมูลนั้นจะปรากฏเมื่อห้องเข้ามาใน `CHAT_HUB` หรือเมื่อผู้ดูแลเปิดแท็บที่อ่าน source นั้นโดยตรง

`chat_order_inbox_current` เป็นตารางถาวรหนึ่งแถวต่อหนึ่งห้องออเดอร์ปัจจุบัน ใช้ `order_inbox_id` เป็น identity และใช้ `chat_link_key` เป็น unique room key ของ current order/tracking โดยทุกแถวที่มี tracking ต้องมี `phone` และต้องตรงกับเบอร์ของออเดอร์หลัง normalize

## 3. คีย์ห้องและกฎ 1 ต่อ 1

คีย์ถาวรของห้องคือ:

```text
chat_link_key = page_id + "_" + thread_id
```

ตัวอย่าง:

```text
page_id   = 1064404466767377
thread_id = t_2509013922921188
chat_link_key = 1064404466767377_t_2509013922921188
```

กฎการดันการ์ด:

1. การ์ดหนึ่งใบแทนหนึ่ง `chat_link_key`
2. ห้ามใช้ `alert_id` เป็นคีย์ห้องหรือคีย์ออเดอร์
3. ห้ามสร้างการ์ดใหม่เพราะมี notification เพิ่ม
4. ห้ามสร้างการ์ดใหม่เพราะมี tracking message เพิ่ม
5. ถ้า `CHAT_HUB` และ `chat_order_inbox_current` มีห้องเดียวกัน ให้ merge เป็นการ์ดเดิม
6. ถ้ามีเฉพาะ `chat_order_inbox_current` ห้ามสร้างการ์ดในแท็บทั้งหมด
7. ถ้าไม่มี `chat_link_key` ให้ fallback ด้วยคู่ `page_id + thread_id` แล้วสร้าง canonical key ก่อนนำไปใช้งาน
8. `message_id` และ `message_row_id` เป็นคีย์ของข้อความ ไม่ใช่คีย์ห้อง

ใน client การ map ห้องใช้คีย์ runtime แบบ `page_id:thread_id` ได้ แต่ข้อมูลถาวรและการ join ระหว่างตารางต้องยึด `chat_link_key`

## 4. การอ่านรายการห้อง

ลำดับการอ่านรายการห้องมีดังนี้:

```text
CHAT_HUB
  ↓ รายการห้องและ latest room activity
chat_order_inbox_current
  ↓ enrich ด้วย order/tracking ของ chat_link_key เดียวกัน
canonical chat mapper
  ↓ รวมเป็นหนึ่ง Thread ต่อ page_id:thread_id
Web / Mobile inbox
```

Server ใช้ `CHAT_HUB` เป็นรายการหลัก และอ่าน `chat_order_inbox_current` แบบ server-side ด้วย Chat credential จากนั้น merge ด้วย `chat_link_key` ก่อนส่งให้ Web หรือ Mobile

ห้ามส่ง service role key ไป browser ทุกกรณี Browser เรียก server route หรือ tRPC เท่านั้น

ถ้า current row ไม่มีห้องใน `CHAT_HUB` ให้เก็บการอัปเดตไว้แบบเงียบ ๆ ห้ามใช้ current row เป็นเหตุผลในการเพิ่มการ์ดในรายการหลัก การ์ดจะเกิดจาก `CHAT_HUB` เท่านั้น

## 5. การอ่าน full history ของห้อง

เมื่อเปิดห้อง ให้โหลดข้อมูลจากสอง source แยกกัน:

```text
Cust_Chat⭐BINARY_xXx_STAR → _speaker = customer
Pg_Chat⭐BINARY_xXx_STAR   → _speaker = page
```

แต่ละแถวต้องคง `message_id`, `message_row_id`, `chat_link_key`, `speaker`, `time`, `occurred_at` และข้อความของ source นั้นไว้

ข้อความใหม่เป็น append-only ด้วย `POST/INSERT` การแก้ข้อความเดิมต้องกรองด้วย `message_id` ตาม contract ของ source นั้น ห้ามใช้ `chat_link_key` เป็น unique key ของข้อความ

การรวม history ทำได้เฉพาะใน memory เพื่อแสดง timeline ไม่ใช่การเขียนทับแถวต้นทาง

## 6. กฎเวลา ROOM 02

n8n สร้างเวลาใน payload จากเวลาของข้อความ Facebook แล้วส่งเข้า Chat Project เว็บต้องอ่านค่าที่ส่งมา ไม่สร้างเวลาใหม่จากตารางอื่น

| ฟิลด์ | ความหมาย | การใช้งาน |
| --- | --- | --- |
| `occurred_at` | timestamp จริงของเหตุการณ์ | เรียงข้อความและเลือกข้อความล่าสุด |
| `time` | timestamp ISO ของเหตุการณ์ | ใช้เป็น event timestamp ตาม contract |
| `time_th` | เวลาไทยเต็ม | แสดงเวลาไทยเต็มของ event |
| `message_time_display` | เวลาสำหรับการ์ด/รายการห้อง | แสดงบนการ์ดห้อง |
| `customer_message_time_th` | เวลาข้อความลูกค้า | แสดงคู่กับ latest customer message |
| `page_message_time_th` | เวลาข้อความเพจ | แสดงคู่กับ latest page message |

กฎบังคับ:

- เรียงข้อความด้วย `occurred_at`
- ใช้ `time` เป็น timestamp ISO ของ event เมื่อมีค่า
- แสดงเวลาบนการ์ดด้วย `message_time_display`
- แสดง latest customer message คู่กับ `customer_message_time_th`
- แสดง latest page message คู่กับ `page_message_time_th`
- ห้ามสร้างเวลาใหม่จาก `created_at`
- ห้ามใช้เวลา ROOM 03 มาแทนค่า ROOM 02
- ถ้าเวลาไม่ครบ ให้แสดงค่าว่างหรือสถานะข้อมูลขาด ห้ามเดาเวลาใหม่

`order_time_display` ใช้สำหรับ business-day ของ current order และการจัดกลุ่ม order/tracking เท่านั้น ไม่ใช้แทน `message_time_display` บนการ์ด ROOM 02

## 7. การแยกออเดอร์กับเลขพัสดุ

ออเดอร์และเลขพัสดุอยู่ในการ์ดห้องเดียวกัน แต่ตัวนับและตัวกรองเป็นคนละหน้าที่

### ออเดอร์

แท็บออเดอร์อ่าน current order signal จาก `chat_order_inbox_current` ที่ merge เข้า Thread แล้วนับตามรอบธุรกิจ Bangkok เวลา 14:00–13:59

ออเดอร์ถือว่ามี signal เมื่อมีอย่างใดอย่างหนึ่ง:

- `order_number` หรือ `order_number_display`
- `currentThreadTotalBills` มากกว่า 0
- `tracking_number`
- `drakside_tracking_message`
- `facebook_tracking_message`
- `facebook_tracking_status`
- `facebook_tracking_sent_at` หรือ `sent_at`

การตัดรอบใช้เวลาของ ROOM2/current payload ตามลำดับนี้:

```text
order_time_display
→ order_time
→ timestamp ของ event tracking ที่มากับ payload
→ occurred_at
```

### เลขพัสดุ

แท็บเลขพัสดุนับแยกโดยดูจาก:

- `tracking_number`
- `drakside_tracking_message`
- `facebook_tracking_message`

ห้องหนึ่งใบสามารถถูกนับทั้งแท็บออเดอร์และแท็บเลขพัสดุได้ เพราะสองแท็บนี้ตอบคำถามคนละข้อ

## 8. กฎปุ่มจ่อเลข

ข้อความหลักของปุ่มจ่อเลขคือ `drakside_tracking_message` ปุ่มต้องอ่านจาก Thread ที่ merge จาก `chat_order_inbox_current` เท่านั้น

ถ้า `facebook_tracking_status` มีคำว่า `SENT` ให้ถือว่าส่งออโต้แล้วทันที ค่าที่ต้องดักรวมถึง:

```text
SENT
⚡SENT
✅ SENT
```

เมื่อพบ `SENT` หรือมี `facebook_tracking_sent_at`/`sent_at`:

- disable ปุ่มจ่อเลข
- ไม่เติม `drakside_tracking_message` ลงช่องข้อความ
- ไม่อนุญาตให้จ่อซ้ำจาก action สำรอง
- แสดงสถานะว่าส่งออโต้แล้ว

ถ้ายังไม่ส่งออโต้ ให้ใช้ `drakside_tracking_message` เป็นข้อความที่เตรียมลงช่องแชท ผู้ใช้ตรวจสอบและกดส่งเอง

### ประกาศเพิ่ม · กติกาโฟร์ส่งเลข

โฟร์ส่งเลขต้องส่ง `phone` ของผู้รับมาพร้อม tracking ทุกครั้ง และต้องใช้ `phone` ที่ normalize แล้วเป็นตัวชนกับ current order ก่อนบันทึกหรือส่งข้อความ tracking:

1. normalize เบอร์ให้เหลือเลข 10 หลัก เช่น `095-092-0912` → `0950920912`
2. ค้นหาและยืนยันออเดอร์ด้วย `phone` เท่านั้น ห้ามใช้ `order_number`, `preview` หรือ `chat_link_key` แทนการชนลูกค้า
3. เมื่อ phone ตรงกับ current order แล้ว จึงใช้ `chat_link_key` เพื่อส่งข้อความเข้าห้องที่ถูกต้อง
4. ถ้าไม่มี phone, phone ไม่ตรง, หรือพบหลายออเดอร์ที่ระบุไม่ได้แน่ชัด ให้หยุดการส่งและส่งเข้า queue ตรวจสอบ ห้ามเดาแมปจากข้อความหรือเลขออเดอร์
5. ข้อความที่โฟร์ส่งสำเร็จยังคงบันทึกใน `Pg_Chat⭐BINARY_xXx_STAR` เป็นประวัติ append-only และสถานะปัจจุบันอยู่ใน `chat_order_inbox_current`

สรุปสั้นสำหรับ workflow: **phone ชนลูกค้า/ออเดอร์ → chat_link_key ชี้ห้อง → Pg_Chat เก็บข้อความที่ส่งแล้ว**

การชนกับโต๊ะเลขให้ SQL ฝั่ง Parcel เป็นผู้ตัดสินผ่าน `public.match_four_parcel_by_phone(phone)` เท่านั้น ตัว workflow ห้ามค้น `parcels` เองด้วยเลขออเดอร์หรือ room key หากผลเป็น `ambiguous` หรือ `not_found` ต้องหยุดการส่งเลขและเข้า queue ตรวจสอบก่อน

## 9. การแยก Web และ Mobile

Web และ Mobile ใช้ data contract เดียวกัน แต่เป็นคนละ UI runtime

| ส่วน | ไฟล์หลัก | หน้าที่ |
| --- | --- | --- |
| Web | `client/src/pages/ChatHub.tsx` | อ่าน full thread และจัดการหลาย panel |
| Mobile | `client/src/pages/MobileInbox.tsx` | inbox, การ์ดห้อง, tracking action บนมือถือ |
| Shared | `client/src/lib/canonical.ts` | normalize, แยก source, merge เป็น Thread |
| Server | `server/supabase.ts` | อ่าน Chat Project และ merge current order |
| Tests | `client/src/lib/canonicalChatReadContract.test.ts` | regression ของ Chat read contract |

ห้ามเปลี่ยน layout ของ Web เพื่อแก้ Mobile ห้ามใช้ CSS global เพื่อแก้ปัญหาเฉพาะ Mobile และห้ามให้การแก้ shared mapper เปลี่ยน source authority โดยไม่มี regression test ของทั้งสองพื้นผิว

## 10. Flow ที่ถูกต้องของข้อมูล

```text
Facebook customer/page events
  ↓
n8n Chat flows
  ↓
Cust_Chat⭐BINARY_xXx_STAR / Pg_Chat⭐BINARY_xXx_STAR
  ↓
🌠BINARY_xXx_CHAT_HUB
  ↓
server/supabase.ts
  ├─ CHAT_HUB → รายการห้องหลัก
  └─ chat_order_inbox_current → order/tracking enrichment
  ↓
client/src/lib/canonical.ts
  ↓
หนึ่ง Thread ต่อหนึ่ง chat_link_key
  ↓
ChatHub / MobileInbox
```

กระดิ่งใช้ flow แยกต่างหาก:

```text
inbox alerts → notification panel / cursor
```

กระดิ่งไม่สร้างข้อความใน timeline ไม่สร้างการ์ดซ้ำ และไม่ใช้เป็นตัวนับ current order

## 11. ข้อห้ามของ ROOM 02

- ห้ามใช้ `alert_id` เป็น room key, order key หรือ count key
- ห้ามใช้ `chat_link_key` เป็น message primary key
- ห้ามใช้ข้อมูล ROOM 03 มาเติมเวลา ROOM 02
- ห้ามสร้างเวลาใหม่จาก `created_at`
- ห้ามใช้ page message แทน customer message
- ห้าม PATCH ฟิลด์ของอีก source เป็น `null`
- ห้ามใช้ notification arrival เป็นเวลาเรียงการ์ด
- ห้ามสร้างหลายการ์ดจากหลาย alert ของห้องเดียวกัน
- ห้ามสร้างหลายการ์ดจากหลาย tracking field ของห้องเดียวกัน
- ห้ามส่ง Chat service role key ไป browser
- ห้ามรวม layout Web กับ Mobile แบบอัตโนมัติ

## 12. Checklist ก่อน merge

- [ ] ยืนยันว่าเปลี่ยน ROOM 02 และระบุว่าเป็น Web, Mobile, shared หรือ server
- [ ] ตรวจว่า Chat credential มาจาก Chat Project
- [ ] ตรวจว่า `CHAT_HUB` เป็น source ของรายการห้อง
- [ ] ตรวจว่า current order/tracking join ด้วย `chat_link_key`
- [ ] ตรวจว่าได้หนึ่งการ์ดต่อหนึ่ง `chat_link_key`
- [ ] ตรวจว่า `alert_id` ไม่ถูกใช้เป็น room/order count key
- [ ] ตรวจว่า Cust และ Pg ถูกอ่านแยก source
- [ ] ตรวจว่า full history เป็น append-only
- [ ] ตรวจว่าเรียงข้อความด้วย `occurred_at`
- [ ] ตรวจว่าการ์ดใช้ `message_time_display`
- [ ] ตรวจว่าไม่ใช้ `created_at` หรือ ROOM3 time
- [ ] ตรวจว่าออเดอร์นับตาม 14:00–13:59 Bangkok
- [ ] ตรวจว่า `⚡SENT` disable ปุ่มจ่อเลข
- [ ] รัน `canonicalChatReadContract` regression tests
- [ ] รัน build และ `git diff --check`
