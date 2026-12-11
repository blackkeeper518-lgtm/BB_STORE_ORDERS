# แนวทางอ่านแชทและดันการ์ดห้องแบบ 1 ต่อ 1

แก้ไขล่าสุด: 11/12/2569 15:18 น.

เอกสารฉบับนี้อธิบาย implementation ปัจจุบันของ ROOM2/โฟร์แชท โดยถือว่าแชทเป็นระบบเดียว ไม่แยก logic ตามคำว่า mobile หรือ web หน้าที่แจ้งเตือนของแชททั้งหมดอยู่ที่ ROOM2/`MobileInbox` เพียงจุดเดียว

## 1. หลักการกลาง

ระบบใช้ key ห้องเป็นคู่เดียวเท่านั้น:

```text
page_id + thread_id
```

ห้องเดียวกันต้องไม่ถูกสร้างซ้ำเพราะข้อมูลมาจากคนละตารางหรือถูกเปิดจากคนละหน้าจอ

`🌠BINARY_xXx_CHAT_HUB` เป็นวิวกลางสำหรับรายการการ์ดห้อง ส่วน `Cust_Chat⭐BINARY_xXx_STAR` และ `Pg_Chat⭐BINARY_xXx_STAR` ใช้สำหรับอ่านประวัติของห้องที่เปิดอยู่และบันทึกข้อความขาออกตาม flow จริง

เว็บไม่ตีความ schema ของ n8n ซ้ำ ไม่เดา `speaker` เพิ่ม ไม่สร้างข้อความหรือเวลา fallback และไม่ใช้ข้อความที่โหลดมาแล้วเป็นแหล่งสร้างกระดิ่ง

## 2. แหล่งแจ้งเตือนที่ถูกต้อง

แหล่งแจ้งเตือนเดียวคือ:

```text
n8n → public.inbox_alerts → chat.pollNotifications → ROOM2
```

ตารางแชทหลักไม่ใช่แหล่ง polling notification:

- `Cust_Chat⭐BINARY_xXx_STAR` ไม่ถูกอ่านเพื่อสร้างกระดิ่ง
- `Pg_Chat⭐BINARY_xXx_STAR` ไม่ถูกอ่านเพื่อสร้างกระดิ่ง
- เว็บไม่ตรวจ `speaker` เพื่อแยกลูกค้า/เพจในขั้น notification
- เว็บไม่ใช้ `detectOrderSignal()` เดาออเดอร์จากข้อความ
- เว็บไม่สร้าง notification จาก `tracking_number` หรือข้อความที่โหลดในห้อง

`inbox_alerts` เป็น append-only event center ที่ n8n เตรียม `alert_id`, `dedupe_key`, `alert_type`, `page_id`, `thread_id`, `facebook_name`, `preview`, `order_number`, `occurred_at` และ `alert_time_display` มาให้แล้ว

ประเภทที่ ROOM2 ใช้ปัจจุบันคือ:

| `alert_type` | ผลลัพธ์ |
|---|---|
| `new_message` | แจ้งข้อความลูกค้าใหม่และนับข้อความใหม่ของห้อง |
| `new_order` | แจ้งออเดอร์ใหม่และนับออเดอร์ของห้อง |
| ประเภทอื่น | ไม่สร้างกระดิ่ง แต่ cursor ยังเดินตามแถวที่อ่านสำเร็จ |

## 3. Cursor และ dedupe

`chat.pollNotifications` อ่าน `public.inbox_alerts` ด้วย `alert_id`:

- รอบแรก เมื่อ cursor ยังไม่มีค่า จะอ่าน `alert_id` ล่าสุดเพียงหนึ่งแถวเพื่อสร้างจุดเริ่มต้น แล้วไม่แจ้งเตือนข้อมูลเก่า
- รอบถัดไปอ่านเฉพาะ `alert_id > cursor`
- เรียงจากเก่าไปใหม่เพื่อประมวลผลตามลำดับ
- จำกัดไม่เกิน 50 แถวต่อ request
- ขยับ cursor เฉพาะเมื่อ request สำเร็จ
- ถ้า request ล้มเหลว cursor เดิมยังอยู่ และรอบถัดไปจะอ่านซ้ำอย่างปลอดภัย
- `dedupe_key` ที่ n8n สร้างเป็นตัวระบุ event; เว็บไม่สร้าง dedupe เชิงธุรกิจใหม่ แต่เก็บ key ที่เห็นแล้วเพื่อไม่แสดงซ้ำใน state ของ browser

การรวม notification ใช้ `page_id + thread_id + kind` ทำให้หลาย event ของห้องเดียวกันเพิ่ม count ในรายการเดียว ไม่สร้าง card หรือ notification ซ้ำหลายรายการ

## 4. Owner ของ notification

`MobileInbox.tsx` เป็น owner เดียวของแชท notification ทั้งระบบ:

1. เรียก `trpc.chat.pollNotifications`
2. ส่ง cursor จาก state ปัจจุบัน
3. reconcile แถวจาก `inbox_alerts`
4. เก็บ state ใน localStorage ของ browser
5. อัปเดต count ข้อความ/ออเดอร์
6. เล่นเสียงและแสดงกระดิ่ง
7. ดัน card ห้องที่เกี่ยวข้อง
8. เปิดห้องด้วย `page_id + thread_id`

`DashboardLayout.tsx` ไม่ polling ไม่อ่าน notification state ไม่แสดง badge และไม่มีแผงแจ้งเตือนซ้ำแล้ว ปุ่มจาก layout ทำหน้าที่เพียงนำผู้ใช้เข้า ROOM2

`ChatHub.tsx` ไม่เป็น owner ของกระดิ่ง และไม่อ่าน `inbox_alerts` เพื่อสร้าง notification

`SecretGallery.tsx` เป็นเพียงหน้าตั้งค่าเสียง/เปิดปิดเพจ ไม่ใช่ runtime polling

## 5. การดัน card แบบ 1 ต่อ 1

เมื่อ notification ใหม่เข้ามา ROOM2 ใช้ `page_id + thread_id` เป็น key เดียวกันกับ card:

```text
notification event
  → threadKey = page_id:thread_id
  → หา card ห้องเดิม
  → อัปเดต timestamp สำหรับการจัดอันดับ
  → ดัน card ห้องนั้นขึ้นบนสุด
```

พฤติกรรมที่ต้องได้:

| เหตุการณ์ | กระดิ่ง | card ห้อง | การ์ดขึ้นบนสุด |
|---|---:|---:|---:|
| `new_message` จากลูกค้าใน `inbox_alerts` | ใช่ | ใช่ | ใช่ |
| `new_order` จาก `inbox_alerts` | ใช่ | ใช่ | ใช่ |
| เพจส่งข้อความสำเร็จ | ไม่สร้าง notification ลูกค้า | refresh card หลังส่ง | ใช่ |
| ไม่มี event ใหม่ | ไม่แจ้งเตือน | ไม่โหลดรายการใหม่ | อยู่ที่เดิม |

notification ไม่สร้าง card ห้องใหม่เอง ถ้า card ยังไม่อยู่ในชุดที่ browser โหลดไว้ การดึง card ล่าสุดจะมาจาก CHAT_HUB ในรอบ fallback หรือจากปุ่ม refresh

## 6. CHAT_HUB และการโหลดรายการห้อง

Server อ่านรายการจากวิวกลางด้วย projection ของคอลัมน์ที่จำเป็น ไม่ใช้ `select=*` สำหรับเส้นทาง CHAT_HUB

ค่าที่ใช้ใน implementation ปัจจุบัน:

- server initial default: 50 แถว
- server cap: ไม่เกิน 300 แถวต่อ request
- ROOM2 initial query ปัจจุบันขอ 100 ห้อง
- ปุ่ม/การ refresh manual ของ ROOM2 ดึง 100 ห้อง
- การโหลดเพิ่มแบบ manual ดึง 200 ห้องและ merge ภายใน client ไม่เกิน 200 card ที่เก็บไว้
- fallback อัตโนมัติดึง CHAT_HUB ล่าสุด 20 ห้องทุก 2 นาที
- fallback ใช้สำหรับกู้การอัปเดต card เมื่อ notification มาไม่ครบหรือ browser พลาดรอบ polling
- fallback ไม่สร้างกระดิ่ง ไม่สร้าง notification ย้อนหลัง และไม่อ่านประวัติข้อความ

การ merge card ใช้ `page_id + thread_id` และจัดอันดับด้วยเวลาจากแถว CHAT_HUB/เวลาที่ notification เพิ่งเข้ามา จึงไม่ต้องโหลด 50 หรือ 300 ห้องใหม่ทุกครั้งที่มีข้อความใหม่

## 7. การเปิดประวัติห้อง

เมื่อเปิดห้อง เว็บเรียก server ด้วย:

```text
page_id + thread_id
```

server อ่านข้อความจากทั้ง:

- `Cust_Chat⭐BINARY_xXx_STAR`
- `Pg_Chat⭐BINARY_xXx_STAR`

แล้วรวมเรียงเป็น timeline เดียวของห้องนั้น ข้อมูลแสดงผลยึดฟิลด์ที่ n8n เตรียมไว้ เช่น:

- เรียงเหตุการณ์: `occurred_at`
- machine/source time: `time`
- เวลาไทยที่ n8n เตรียม: `time_th`
- label บนการ์ด/bubble: `message_time_display`
- ข้อความลูกค้า: `customer_message_text`
- ข้อความเพจ: `page_message_text`
- lane: `speaker`
- สถานะส่ง: `is_sent`

เว็บไม่แปลง timezone Bangkok ซ้ำและไม่ใช้เวลา fallback เพื่อทดแทนค่าจาก n8n

ประวัติห้องที่เปิดอยู่มี query refresh ของข้อความตาม configuration ปัจจุบัน แต่เป็นเฉพาะห้องที่เปิด ไม่ใช่การ refresh รายการห้องทั้งหมด และไม่เกี่ยวกับ cursor ของ `inbox_alerts`

## 8. กรณีเพจส่งข้อความ

flow ปัจจุบันคือ:

1. `sendReply` ส่งข้อความตาม route เดิม
2. ข้อความขาออกถูกบันทึกลง `Pg_Chat` ตาม flow ฝั่ง server/n8n
3. ไม่สร้าง `new_message` ให้ลูกค้า
4. ROOM2 refresh ข้อความห้องที่เปิดและ sync CHAT_HUB card หลังส่งสำเร็จ
5. card ห้องนั้นถูก merge ด้วย `page_id + thread_id` และขยับตามกิจกรรมล่าสุด

ดังนั้นเพจตอบแล้ว card ต้องขยับ แต่กระดิ่งลูกค้าไม่ควรดังจากข้อความขาออก

## 9. การลดภาระ Supabase

กติกาปัจจุบัน:

- ไม่อ่าน notification ทีละ 1,000 หรือวนถึง 10,000
- notification batch สูงสุด 50
- ไม่ใช้ตารางข้อความเป็น notification feed
- ไม่โหลด CHAT_HUB ทั้งชุดทุกครั้งที่มี event
- ใช้ notification state และ cursor ใน browser
- ใช้ lock กัน CHAT_HUB request ซ้อน
- fallback ใช้เพียง 20 ห้องล่าสุดทุก 2 นาที
- ปุ่ม manual refresh ยังคงเป็นระบบสำรอง
- การเปิดห้องอ่านเฉพาะ `page_id + thread_id`
- ไม่ใช้ counter ที่คำนวณจากข้อความในห้องเพื่อขับกระดิ่งหรือแท็บรวม

## 10. ค่าปัจจุบันสำหรับตรวจรับ

- key ห้อง: `page_id + thread_id`
- source notification: `public.inbox_alerts` เท่านั้น
- alert cursor: `alert_id`
- notification batch: สูงสุด 50
- initial baseline: อ่าน `alert_id` ล่าสุดหนึ่งแถวแล้วหยุด
- source dedupe: `dedupe_key` จาก n8n
- initial CHAT_HUB server default: 50
- ROOM2 initial/manual sync: 100
- ROOM2 manual load-more: 200
- client fallback sync: 20 ห้องทุก 2 นาที
- card retention ใน client: สูงสุด 200 ห้อง
- notification owner: ROOM2 / `MobileInbox` เท่านั้น
- global layout: ไม่มี badge/แผง/consumer notification

## 11. เกณฑ์ตรวจรับหลัง deploy

1. n8n เพิ่ม `new_message` ใน `inbox_alerts` แล้ว ROOM2 ได้กระดิ่งหนึ่ง event ตาม `dedupe_key`
2. event เดิมซ้ำไม่เพิ่ม count ซ้ำ
3. `new_order` แยก count จาก `new_message` ได้ถูกต้อง
4. event ใหม่ดัน card ที่มี key เดียวกันขึ้นบนสุด
5. เพจส่งข้อความแล้ว card ขยับ แต่ไม่เกิด notification ลูกค้า
6. หน้าอื่นและ global layout ไม่แสดงกระดิ่งหรือ badge ซ้ำ
7. รอบแรกหลังเปิด browser ไม่ย้อนแจ้ง event เก่า
8. request notification ล้มเหลวแล้ว cursor เดิมยังอยู่
9. เมื่อ notification ขาด fallback ดึง CHAT_HUB ล่าสุด 20 ห้องทุก 2 นาที
10. ปุ่ม refresh เองยังดึงรายการล่าสุดได้
11. เปิดห้องแล้วใช้ `page_id + thread_id` และเห็นข้อความจาก Cust/Pg ครบตามข้อมูลจริง
12. ไม่มี query notification ที่อ่าน `Cust_Chat/Pg_Chat` โดยตรง

## 12. สถานะ branch ปัจจุบัน

การเปลี่ยนแปลงสำคัญที่เกี่ยวข้อง:

- `35ca021` — เพิ่ม fallback CHAT_HUB ล่าสุด 20 ห้องทุก 2 นาที
- `4a8d6a7` — ทำให้ ROOM2 เป็น notification consumer เพียงจุดเดียว และตัด legacy consumer/logic จาก DashboardLayout กับ notification reconciliation

Branch ที่ใช้งาน:

```text
fix/outgoing-chat-display-time
```

ยังไม่ได้ deploy อัตโนมัติ ผู้ใช้เป็นผู้เลือก deploy เอง
