# ROOM 03 · PARCEL RETURN

> ศูนย์ติดตามพัสดุและเลขติดตาม · แยกจากฐานแชทและฐานออเดอร์

## ROOM NAVIGATION

[01 · ORDER](room-01-order-control-manual.md) · [02 · CHAT](room-02-chat-control-manual.md) · [03 · PARCEL](room-03-parcel-return-manual.md) · [04 · PRIVATE VAULT / THEME](room-04-private-vault-manual.md)

## 1. ภารกิจของห้อง

ROOM 03 · PARCEL RETURN ใช้สำหรับอ่านข้อมูลพัสดุ เลขติดตาม และการจับคู่เบอร์จาก Parcel/Tracking Supabase Project เท่านั้น

หน้าที่หลัก:

- แสดงคิวจับคู่พัสดุ
- แสดงเลข tracking
- แสดงผู้รับ ที่อยู่ COD และเบอร์ที่มากับไฟล์ขนส่ง
- จับคู่ข้อมูลด้วยเบอร์หรือ order reference ตาม contract จริง
- แสดงประวัติการส่งที่ Parcel Project อนุญาต

ข้อมูลพัสดุมี schema ของตัวเอง ห้ามเดาคอลัมน์จาก Order หรือ Chat Project

## 2. Lane และแหล่งข้อมูล

- Room: `ROOM 03 · PARCEL RETURN`
- Lane: `parcel`
- Project: Parcel/Tracking Supabase Project เท่านั้น
- หน้าที่: พัสดุ เลขติดตาม และการจับคู่เบอร์

### Environment contract

```text
PARCEL_SUPABASE_URL
PARCEL_SUPABASE_SERVICE_ROLE_KEY   # server-side เท่านั้น
```

ใช้ connection ของ Parcel Project เท่านั้น และห้ามนำ key ไปไว้ใน browser หาก policy กำหนดให้ server เป็นผู้เข้าถึง

## 3. ตารางหลัก

```text
parcels
🦅ROGUE_xXx_SHIPPINGz
📓DEAD_xXx_NOTE
```

ตาราง `parcels` เป็นข้อมูลของ Room 03 เท่านั้น ตัวอย่างโครงสร้างที่ใช้อ้างอิงต้องตรวจ schema จริงใน Project ก่อนส่ง n8n:

```text
id
pickup_date
tracking_number
consignee
phone_number
address
cod_amount
order_phone
order_number
```

ชื่อและชนิดข้อมูลต้องยึด schema จริง หาก n8n ส่งคอลัมน์ที่ไม่มีอยู่ จะเกิดปัญหา schema cache เช่น `PGRST204`

## 4. กฎการอ่านและจับคู่

- ใช้ `phone_number` และ/หรือ `order_phone` ตามหน้าที่ของฟิลด์จริง
- ถ้าไฟล์ขนส่งกำหนดฟิลด์ต้นทางเป็น `extracted_phone` ให้ map มายังฟิลด์ที่มีอยู่จริงก่อนเขียน
- ตรวจเลข tracking และ unique constraint จาก schema จริง
- ไม่เพิ่ม `normalized_phone` หรือคอลัมน์ใหม่ใน request โดยไม่สร้าง migration ใน Parcel Project ก่อน
- ไม่อ่านสถานะจากโต๊ะ Order มาแทนข้อมูล tracking ของ Parcel
- ไม่ส่งฟิลด์ที่ไม่มีใน `parcels` จาก n8n

## 5. สิทธิ์

### อ่านได้

- ข้อมูลพัสดุ
- เลข tracking
- ชื่อผู้รับ ที่อยู่ และ COD ตาม schema จริง
- เบอร์สำหรับจับคู่ตาม policy
- ประวัติการส่งที่อยู่ใน Parcel Project

### เขียนได้

โดยทั่วไป n8n เป็นเจ้าของการนำเข้าข้อมูลพัสดุ หน้าเว็บอ่านเป็นหลัก การเขียนจากเว็บต้องมี policy และ action ที่ระบุไว้ชัดเจนก่อนเสมอ

### ห้าม

- เขียนไปยังตาราง Chat หรือ Order จากหน้า Parcel
- เดาชื่อ column จาก Project อื่น
- ใช้ credentials ของ Room 01, 02 หรือ 04
- ใช้ข้อมูล Parcel ไปเปลี่ยนสถานะ Order โดยอัตโนมัติหากไม่มี contract รองรับ

## 6. Data flow

```text
Shipping file / carrier data
  ↓
n8n parcel import and field mapping
  ↓
Parcel/Tracking Supabase Project
  ↓
Parcel UI
  ↓
Tracking / phone match / delivery history
```

## 7. การแก้ error ที่พบบ่อย

### `PGRST204: Could not find column`

1. เปิด schema ของ Parcel Project
2. ตรวจว่าชื่อ column มีอยู่จริงหรือไม่
3. ตรวจชนิดข้อมูลและชื่อใน n8n
4. แก้ mapping ให้ตรง schema หรือสร้าง migration ใน Project นี้โดยเฉพาะ
5. ห้ามแก้โดยยืมชื่อ column จาก Order หรือ Chat

### ไม่พบตาราง

ตรวจ URL และ key ว่าเป็น Parcel Project หรือไม่ก่อนตรวจชื่อโต๊ะ เพราะชื่อโต๊ะซ้ำกันข้าม Project ได้

## 8. ไฟล์จริงที่เกี่ยวข้อง

| ไฟล์ | หน้าที่ | ขอบเขต |
| --- | --- | --- |
| `client/src/pages/ParcelImport.tsx` | นำเข้าหรือเตรียมข้อมูลพัสดุ | ใช้กับ Parcel flow เท่านั้น |
| `client/src/pages/ParcelLookup.tsx` | ค้นหาเลขพัสดุ/เบอร์ | อ่าน Parcel Project |
| `client/src/pages/ParcelMapping.tsx` | หน้าจับคู่ข้อมูลพัสดุ | ใช้ mapping contract ของ Parcel |
| `client/src/lib/canonical.ts` | canonical mapping ที่อาจถูกใช้ร่วม | แก้ต้องตรวจผลกระทบข้าม Room |
| `client/src/lib/supabaseClient.ts` | client access ที่เกี่ยวข้องกับ Supabase | ต้องเลือก Project ให้ถูก lane |
| `server/supabase.ts` | server-side access | ห้ามใช้ key ข้าม Room |
| `docs/system-room-table-map.md` | แผนที่รวมและ contract | source of truth ระดับระบบ |

## 9. จุดที่ห้ามรื้อโดยไม่จำเป็น

Parcel เป็นสายอ่านข้อมูลจากขนส่งและจับคู่ข้อมูลเป็นหลัก ไม่ควรย้าย logic การคัดกรองของ n8n มาไว้ในหน้าเว็บโดยไม่จำเป็น และไม่ควรทำให้ Parcel กลายเป็นเจ้าของสถานะ Order หรือ Chat

ถ้าต้องเพิ่มฟิลด์ ให้ตรวจ schema ของ `parcels` ใน Parcel Project ก่อนเสมอ ระบุ migration และ n8n mapping ให้ชัด ห้ามแก้ด้วยการเดาชื่อ column หรือเพิ่ม field ใน request อย่างเดียว

## 10. Checklist ก่อนแก้ไข

- [ ] ยืนยันว่าเป็น ROOM 03 · PARCEL RETURN
- [ ] ใช้ Parcel/Tracking Project และ lane `parcel`
- [ ] ตรวจ schema `parcels` จริง
- [ ] ตรวจ `tracking_number`, `phone_number`, `order_phone`
- [ ] ตรวจ mapping ของ `extracted_phone` หากมาจากไฟล์ขนส่ง
- [ ] ตรวจ unique constraint ก่อนใช้ upsert
- [ ] ไม่ส่งฟิลด์ที่ไม่มีอยู่จริง
- [ ] ทดสอบ n8n ด้วยข้อมูลจำลองก่อนข้อมูลจริง
- [ ] ตรวจว่าไม่ได้แก้ logic ของ Order หรือ Chat ปน
- [ ] ระบุ Project ที่ต้องรัน SQL ทุกครั้ง
