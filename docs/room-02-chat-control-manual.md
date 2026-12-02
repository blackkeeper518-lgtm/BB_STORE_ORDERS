# ROOM 02 · CHAT CONTROL

> ศูนย์รวมประวัติการสนทนาลูกค้าและเพจ · แยก source ให้ชัด · ไม่ทับข้อความเดิม

## ROOM NAVIGATION

[01 · ORDER](room-01-order-control-manual.md) · [02 · CHAT](room-02-chat-control-manual.md) · [03 · PARCEL](room-03-parcel-return-manual.md) · [04 · PRIVATE VAULT / THEME](room-04-private-vault-manual.md)

## 1. ภารกิจของห้อง

ROOM 02 · CHAT CONTROL ใช้สำหรับอ่านและแสดงบทสนทนาจากลูกค้าและเพจใน Chat Supabase Project โดยต้องรักษาลำดับข้อความและแหล่งที่มาของแต่ละข้อความให้ถูกต้อง

หน้าที่หลัก:

- แสดง full thread history
- แยกข้อความฝั่งลูกค้าและฝั่งเพจ
- แสดง latest message ของแต่ละฝั่งแยกกัน
- รักษาข้อความใหม่แบบ append-only
- ค้นหาห้องสนทนาและเชื่อมโยงด้วยคีย์ที่ถูกต้อง

ห้องนี้ไม่ควรอ่านหรือเขียนโต๊ะ Order, Parcel หรือ Private Vault เพียงเพราะชื่อฟิลด์หรือชื่อโต๊ะคล้ายกัน

## 2. Lane และแหล่งข้อมูล

- Room: `ROOM 02 · CHAT`
- Lane: `chat`
- Project: Chat Supabase Project เท่านั้น
- หน้าที่: ข้อความลูกค้า/เพจและ inbox

### Environment contract

```text
CHAT_SUPABASE_URL
CHAT_SUPABASE_SERVICE_ROLE_KEY   # server-side เท่านั้น
```

ต้องใช้ credential ของ Chat Project เท่านั้น และห้ามส่ง service role key ไปฝั่ง browser

## 3. ตารางหลักและ source authority

```text
Cust_Chat⭐BINARY_xXx_STAR = ฝั่งลูกค้า
Pg_Chat⭐BINARY_xXx_STAR   = ฝั่งเพจ
🌠BINARY_xXx_MATRIX       = ตาราง/เลเยอร์เชื่อมโยงตาม contract ของ Chat Project
```

`Cust_Chat⭐BINARY_xXx_STAR` และ `Pg_Chat⭐BINARY_xXx_STAR` เป็นคนละ source กัน หน้าเว็บต้องระบุ sender/source จากข้อมูลจริง ไม่เดาจากข้อความล่าสุดเพียงค่าเดียว

## 4. ฟิลด์สรุปและคีย์

ฟิลด์สรุปต้องอ่านเป็นคู่ของตัวเอง:

```text
customer_latest_message + customer_message_time_th
page_latest_message     + page_message_time_th
```

ห้ามให้ Flow ฝั่งหนึ่งส่งค่าอีกฝั่งเป็น `null` ไปทับข้อมูลเดิม หาก n8n หลาย Flow เขียนคนละเวลา ให้แต่ละ Flow PATCH เฉพาะฟิลด์ที่ตัวเองรับผิดชอบ

ความหมายของคีย์:

```text
chat_link_key  = คีย์ห้อง ไม่ใช่คีย์ข้อความ
message_id     = คีย์ข้อความจากผู้ให้บริการ
message_row_id = primary key ของแถวข้อความ สำหรับ append-only history
```

ข้อความใหม่ต้องใช้ `POST/INSERT` หากต้องแก้ข้อความเดิมให้กรองด้วย `message_id` ตาม contract ไม่ใช่ใช้ `chat_link_key` เป็น unique key ของข้อความ

## 5. กฎการแสดงผล

- แสดงข้อความลูกค้าและเพจตาม source ที่ถูกต้อง
- แสดง full thread history ไม่ทับแถวเก่า
- แยก latest bubble ของลูกค้าและเพจ พร้อมเวลาของตัวเอง
- กรองห้องที่มีแต่ข้อความเพจตามกฎของระบบ
- เรียงข้อความตาม timestamp จริงและตรวจ timezone ให้ตรง contract
- ถ้าข้อมูลขาด ให้แสดงสถานะที่ตรวจสอบได้ ไม่สร้างข้อความหรือ sender ขึ้นเอง

## 6. สิทธิ์

### อ่านได้

- ข้อความลูกค้า
- ข้อความเพจ
- ประวัติเต็มของ thread
- ฟิลด์สรุปและเวลาที่ระบบเตรียมไว้

### เขียนได้

- การเขียนข้อความใหม่ผ่าน n8n/API ที่กำหนด
- การอัปเดตฟิลด์ที่ Flow นั้นรับผิดชอบ
- การแก้ข้อความเดิมด้วย key ที่ถูกต้องตาม policy

### ห้าม

- ใช้ `chat_link_key` เป็น primary key ของทุกข้อความ
- ใช้ข้อมูลฝั่งเพจแทนข้อมูลฝั่งลูกค้า
- PATCH ฟิลด์ของอีก source เป็น `null`
- ใช้ credentials ของ Room 01, 03 หรือ 04
- เปลี่ยนฐานข้อมูลเป็น Order Project เพื่อแก้ปัญหาชั่วคราว

## 7. การแยก Chat Web กับ Chat Mobile

ROOM 02 ใช้ฐานข้อมูลและ Chat contract เดียวกันตามที่กำหนด แต่ **Web กับ Mobile เป็นคนละส่วนของ UI และ runtime** ห้ามนำ layout หรือ component เฉพาะอุปกรณ์ไปปนกันโดยไม่ตั้งใจ

### Chat Web

Web ใช้สำหรับหน้าจอใหญ่ การอ่าน full thread แบบหลายคอลัมน์ การเลือกห้อง และการทำงานที่ต้องเห็นข้อมูลพร้อมกันหลายส่วน

ไฟล์หลักของ Web:

| ไฟล์ | หน้าที่ |
| --- | --- |
| `client/src/pages/ChatHub.tsx` | หน้า Chat หลักบน Web |
| `client/src/pages/LineChat.tsx` | flow แชท/ช่องทาง LINE ตาม route |
| `client/src/components/chat/ChatHubThemeControl.tsx` | ควบคุม visual ของ Chat Hub |
| `client/src/components/chat/ChatReplyScriptPicker.tsx` | เลือกสคริปต์ตอบจาก flow ที่อนุญาต |
| `client/src/components/chat/OrderDeckFrame.tsx` | กรอบข้อมูล Order ที่จับคู่กับแชท |
| `client/src/index.css` | style กลางที่อาจกระทบทุกหน้า |

Web ห้ามสมมติว่า layout แบบ desktop จะใช้บนมือถือได้โดยตรง โดยเฉพาะการแบ่งซ้าย/ขวา ความสูงคงที่ และการเปิดรายละเอียดหลาย panel พร้อมกัน

### Chat Mobile — ส่วนที่หวงหน้าตาเป็นพิเศษ

Mobile ต้องถือเป็นผลิตภัณฑ์คนละส่วนกับ Web ในด้านหน้าตาและการใช้งาน แม้ใช้ data contract เดียวกันก็ตาม เป้าหมายคือเปิดแล้วเห็นแชททันที ปุ่มกดง่าย อ่านง่าย และไม่ถูก keyboard, notch หรือ safe area บัง

ไฟล์หลักของ Mobile:

| ไฟล์ | หน้าที่ | กฎ |
| --- | --- | --- |
| `client/src/pages/MobileInbox.tsx` | หน้า inbox สำหรับมือถือ | ห้ามยก layout จาก Web มาวางทับ |
| `client/src/components/chat/MobileInboxProductDock.tsx` | แถบสินค้า/ข้อมูลเสริมบน Mobile | ต้องรักษาขนาดและตำแหน่งที่ออกแบบไว้ |
| `client/src/components/chat/MobileStockPanel.tsx` | แผง stock สำหรับ Mobile | ห้ามทำให้แชทหลักถูกบีบจนอ่านยาก |
| `client/src/hooks/useMobile.tsx` | ตรวจและควบคุมพฤติกรรมตามอุปกรณ์ | แก้ต้องทดสอบอุปกรณ์จริง/viewport หลัก |
| `client/src/lib/mobileSafeAreaLayout.test.ts` | regression test ของ safe area/layout | ห้ามลบหรือข้าม test |

กฎป้องกันหน้าตา Mobile:

- ห้ามแก้ `MobileInbox.tsx` เพื่อให้เหมือน `ChatHub.tsx` โดยอัตโนมัติ
- ห้ามใช้ CSS global แก้ปัญหา Mobile หากทำ selector เฉพาะ Mobile ได้
- ห้ามเปลี่ยนความสูงแถบ composer, ปุ่มส่ง, safe-area padding หรือ dock โดยไม่ตรวจภาพบนมือถือ
- ห้ามให้ drawer หรือ panel ของ Web โผล่ทับหน้า Mobile
- ห้ามเปลี่ยน Theme ของ Mobile เพียงเพราะกำลังทดลองธีมของ Web
- หากงานตั้งใจแก้เฉพาะ Web ต้องระบุว่า Mobile ไม่ถูกแตะ และตรวจ screenshot/viewport หลัง build

### ส่วนที่ใช้ร่วมกันได้

ส่วนที่ Web และ Mobile ใช้ร่วมกันได้คือ data contract, source authority, การแยก Cust/Pg, key semantics, notification และ upload helper เช่น `client/src/lib/chat-to-canonical.ts`, `client/src/lib/chat-notifications.ts` และ `client/src/lib/chat-image-upload.ts` แต่ UI state, layout state และ interaction state ต้องแยกกัน

## 8. กฎห้ามผสม Web/Mobile

- ห้ามแก้ Mobile โดยเปลี่ยน markup ของ Web แล้วหวังให้ responsive เอง
- ห้ามเพิ่ม CSS global เพื่อแก้ปัญหาหน้า Mobile หาก selector จำกัดเฉพาะ Mobile ได้
- ห้ามให้การแก้ `MobileInbox.tsx` เปลี่ยน source authority หรือ query ของ Chat โดยไม่จำเป็น
- ห้ามให้การแก้ `ChatHub.tsx` ทำให้ safe area, keyboard และปุ่มตอบของ Mobile เสีย
- เมื่อแก้ shared `canonical.ts` หรือ `server/supabase.ts` ต้องทดสอบทั้ง Web และ Mobile
- ก่อน merge ต้องระบุชัดว่าเปลี่ยน Web, Mobile, shared contract หรือหลายส่วนพร้อมกัน

## 9. Data flow

```text
Customer/Page provider
  ↓
n8n Chat flows
  ↓
Chat Supabase Project
  ↓
server/supabase.ts + canonical chat read contract
  ↓
Chat UI / full thread / latest bubbles
```

## 10. ไฟล์สำคัญ

- `client/src/lib/canonical.ts` — chat read contract และการแยก source
- `client/src/lib/canonicalChatReadContract.test.ts` — regression tests ของ Chat contract
- `server/supabase.ts` — server-side Chat access
- `sql/20261114_chat_append_history.sql` — migration สำหรับ append-only history
- `docs/system-room-table-map.md` — แผนที่รวมของทั้ง 4 Room

## 11. Checklist ก่อนแก้ไข

- [ ] ยืนยันว่าเป็น ROOM 02 · CHAT CONTROL
- [ ] ระบุว่าแก้ Web, Mobile หรือ shared contract
- [ ] ใช้ Chat Supabase Project และ lane `chat`
- [ ] ตรวจว่า source เป็น Cust หรือ Pg
- [ ] ตรวจ `chat_link_key`, `message_id`, `message_row_id`
- [ ] ไม่ใช้ `chat_link_key` เป็นคีย์ข้อความ
- [ ] ไม่ให้ Flow หนึ่งทับฟิลด์ของอีกฝั่ง
- [ ] ทดสอบข้อความใหม่หลายแถวในห้องเดียวกัน
- [ ] รัน Chat regression tests
- [ ] ถ้าแก้ shared logic ให้ทดสอบทั้ง Web และ Mobile
- [ ] ตรวจว่า page-only room ถูกจัดการตามกฎ
- [ ] ตรวจ diff ก่อน commit
