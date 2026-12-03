# ROOM 01 · ORDER CONTROL

> ศูนย์ควบคุมออเดอร์จาก n8n · เห็นต้นทาง สถานะ และเวลาจริงในจอเดียว

## ROOM NAVIGATION

[01 · ORDER](room-01-order-control-manual.md) · [02 · CHAT](room-02-chat-control-manual.md) · [03 · PARCEL](room-03-parcel-return-manual.md) · [04 · PRIVATE VAULT / THEME](room-04-private-vault-manual.md)

> ห้องนี้รับชุดออเดอร์ที่ n8n คัดและประกอบแล้ว เพื่ออ่าน ตรวจสอบ และแสดงผลในหน้า Order Control · **SOURCE: n8n · READ ONLY DEFAULT**

## 1. ภารกิจของห้อง

ROOM 01 · ORDER CONTROL คือศูนย์กลางสำหรับอ่านและตรวจสอบข้อมูลออเดอร์ที่ถูกคัดกรองและเตรียมมาจาก n8n แล้วนำมาแสดงในหน้าเว็บ BB STORE

หน้าที่หลักของห้องนี้ในโครงเมนูล่าสุด (เมนู ROOM 01 แยกจาก ROOM 02/03 และ SYSTEM / TOOLS):

- แสดงรายการออเดอร์
- แสดงเลขออเดอร์ ลูกค้า เบอร์ ที่อยู่ และสินค้า
- แสดงยอด COD
- แสดงสถานะการจัดส่ง
- แสดงเวลาหลักของออเดอร์
- แสดงเฉพาะออเดอร์ใหม่ของรอบส่งปัจจุบัน โดยมีรอบอ้างอิงประมาณ 14:00–14:00
- ค้นหา เลือก และคัดลอกข้อมูลออเดอร์เพื่อใช้งานจริง

ออเดอร์เมื่อวานหรือรอบเก่าไม่ควรถูกโหลดเข้าหน้าหลักอัตโนมัติ ให้ค้นจากตารางเมื่อผู้ใช้ร้องขอเท่านั้น

ห้องนี้ไม่ใช่ห้องแชท ไม่ใช่ห้องพัสดุ และไม่ใช่ Private Vault

## 2. Lane และแหล่งข้อมูล

- Room: `ROOM 01 · ORDER`
- Lane: `main` / `order`
- Project: Order Supabase Project เท่านั้น
- หน้าที่: ออเดอร์ สินค้า สี ราคา mapping และ stock

ห้ามใช้ URL, key, client, table หรือ logic ของ Room 02, Room 03 หรือ Room 04 แทน แม้ชื่อโต๊ะจะเหมือนกัน

### Environment contract

```text
ORDER_SUPABASE_URL
ORDER_SUPABASE_SERVICE_ROLE_KEY   # server-side เท่านั้น
```

ชื่อ environment variable อาจถูก map ผ่าน UI แต่ความหมายต้องยังเป็นของสาย Order เสมอ ห้ามเปิดเผย service role key ใน browser หรือ commit ลง repository

## 3. ตารางหลัก

| ตาราง | หน้าที่ | สิทธิ์โดยทั่วไป |
| --- | --- | --- |
| `🗝️HERMES_ARCHIVE` | ข้อมูลออเดอร์/สัญญาณหลักของสาย Order | อ่านตาม query ที่กำหนด |
| `🌀SINGULARITY_xXx_EXCHANGE` | ข้อมูลแลกเปลี่ยน/ประวัติที่สาย Order ใช้ | อ่านตาม contract |
| `🛒product_master` | ศูนย์กลางสินค้า สี ราคา และข้อมูลสินค้าที่อนุญาต | อ่านเป็นหลัก |
| `inventory` | ข้อมูล stock | อ่าน; การตัด stock ใช้ logic ที่กำหนดเท่านั้น |
| `product_aliases` | ชื่อย่อและ alias สำหรับค้นหาสินค้า | อ่านเป็นหลัก |

### กฎ `🛒product_master`

`🛒product_master` เป็นชื่อมาตรฐานของศูนย์กลางสินค้าใน Project ที่เป็นเจ้าของข้อมูล ไม่ต้องเปลี่ยนเป็น `product_master_01` เพียงเพราะ Room อื่นมีชื่อโต๊ะคล้ายกัน

ชื่อโต๊ะเหมือนกันได้ แต่ Project และ connection อาจต่างกันเสมอ ต้องอ่านด้วย connection ของ Room 01 เท่านั้น

## 4. ฟิลด์และกฎการแสดงผล

ให้ตรวจ schema จริงของ Order Project ก่อนเพิ่ม query หรือฟิลด์ทุกครั้ง ฟิลด์ที่หน้าเว็บใช้ควรระบุใน contract ของโค้ด โดยเฉพาะ:

- `order_number`
- `order_time_display`
- ชื่อลูกค้าและเบอร์โทรศัพท์
- ที่อยู่ปลายทาง
- ข้อมูลสินค้าและจำนวน
- `cod_amount`
- `delivery_status`
- `original` สำหรับเทียบกับก้อนออเดอร์จริง

กฎสำคัญ:

- ใช้ `order_time_display` เป็นเวลาหลักที่ผู้ใช้เห็น หาก contract ของสาย Order กำหนดไว้เช่นนั้น
- เรียงออเดอร์ล่าสุดก่อน
- ตรวจ `delivery_status` ตาม contract ของ ROOM 01 เท่านั้น ไม่เดาสถานะ SENT จาก Room อื่น
- ไม่แสดงฟิลด์ตรวจสอบภายในที่ไม่จำเป็นต่อการทำงานหน้าเว็บ
- n8n เป็นผู้คัดกรองข้อมูลต้นทางแล้ว หน้าเว็บควรอ่านและจัดรูปแบบเท่าที่จำเป็น ไม่ย้าย logic หนักกลับมาซ้ำโดยไม่มีเหตุผล
- ห้ามใช้ `select=*` หรืออ่านกว้าง 1,000 แถวเป็นค่าเริ่มต้นเมื่อการ์ดต้องใช้เพียงชุด field ที่กำหนด
- ต้องรักษา `original` ไว้ใน read contract แม้จะไม่แสดงทั้งก้อนบนการ์ด
- LED หรือ stock indicator ควรเลือกอ่านเฉพาะข้อมูลสินค้าที่จำเป็นจาก `🛒product_master`

## 5. Data flow

```text
n8n
  ↓
Order Supabase Project
  ↓
canonical.ts / server access layer
  ↓
OrderControl.tsx
  ↓
Order Card / Selected Order / Copy Action
```

n8n เป็นผู้คัดกรองและเตรียมข้อมูลต้นทาง ส่วนหน้าเว็บมีหน้าที่อ่าน แสดงผล ค้นหา และจัดรูปแบบการใช้งาน

## 6. สิทธิ์

### อ่านได้

- รายการออเดอร์
- รายละเอียดสินค้า
- ข้อมูลลูกค้าและที่อยู่
- ยอด COD
- เวลาและสถานะที่มี source จริงใน ROOM 01
- ประวัติที่ได้รับอนุญาตให้แสดงในหน้าเว็บ

### เขียนได้

ให้เขียนเฉพาะ action ที่ระบบอนุญาต เช่น การบันทึกการแก้ไขออเดอร์ การอัปเดตสถานะที่ได้รับอนุญาต หรือการเพิ่ม audit log ตาม policy จริง

### ห้ามเขียนหรืออ่านข้ามสาย

- ตาราง Chat ของ Room 02
- ตาราง Parcel ของ Room 03
- ตาราง Private Vault ของ Room 04
- credentials ของ Room อื่น

## 7. ไฟล์จริงที่เกี่ยวข้อง

| ไฟล์ | หน้าที่ | ขอบเขต |
| --- | --- | --- |
| `client/src/pages/OrderControl.tsx` | หน้าศูนย์ควบคุมออเดอร์ | UI ของ Room 01 |
| `client/src/pages/OrderEditor.tsx` | งานแก้ไขออเดอร์ | ใช้เฉพาะ flow ที่ได้รับอนุญาต |
| `client/src/pages/OrderHistory.tsx` | ประวัติการส่ง/ประวัติที่เกี่ยวข้อง | อ่านตาม Order contract |
| `client/src/lib/canonical.ts` | data layer และ canonical mapping | shared Order/Chat logic ต้องระวังผลกระทบ |
| `client/src/lib/canonicalOrderRead.test.ts` | ทดสอบ Order read contract | ต้องรันเมื่อแก้ read logic |
| `client/src/lib/canonicalOrderNotifications.test.ts` | ทดสอบ notification contract | ห้ามข้ามโดยไม่อธิบายเหตุผล |
| `server/supabase.ts` | server-side Supabase access | ห้ามใช้ credential ของ Room อื่น |
| `client/src/index.css` | global style ที่อาจกระทบทุก Room | แก้ visual อย่างระมัดระวัง |

## 8. จุดที่ห้ามรื้อโดยไม่จำเป็น

สาย Order ถูกปรับให้เบาและ logic ลงตัวแล้ว การเพิ่มงานควรเลือกคอลัมน์ที่จำเป็นและต่อเข้าจุดอ่านเดิมก่อน ห้ามรื้อ query หลัก เปลี่ยนชื่อ `🛒product_master` หรือย้ายการคัดกรองของ n8n กลับมาไว้ในหน้าเว็บเพียงเพื่อแก้ปัญหาเฉพาะหน้า

การแก้ `canonical.ts`, `server/supabase.ts` หรือ shared CSS ต้องตรวจผลกระทบต่อ Chat, Parcel และ Theme runtime ก่อนเสมอ หากเป็นการตกแต่งเฉพาะ Order ให้จำกัด selector หรือ component scope ให้แคบที่สุด

## 9. ไฟล์สำคัญ

- `client/src/pages/OrderControl.tsx` — หน้าแสดงและควบคุมออเดอร์
- `client/src/lib/canonical.ts` — data layer และ logic กลาง
- `client/src/index.css` — theme, layout และ visual effect
- `server/supabase.ts` — server-side Supabase access
- `docs/system-room-table-map.md` — แผนที่รวมของทั้ง 4 Room

## 10. Checklist ก่อนแก้ไข

- [ ] ยืนยันว่ากำลังแก้ ROOM 01 · ORDER CONTROL
- [ ] ตรวจว่าใช้ Order Supabase Project
- [ ] ตรวจ lane เป็น `main` / `order`
- [ ] ตรวจ schema และชื่อ column จริง
- [ ] ใช้ `order_time_display` ตาม contract
- [ ] ตรวจ `delivery_status` และ source จริงของสถานะก่อนแสดง
- [ ] รักษา `original` ไว้สำหรับการเปรียบเทียบก้อนข้อมูล
- [ ] เลือกอ่านเฉพาะคอลัมน์ที่จำเป็น
- [ ] ไม่ย้าย logic ของ Chat, Parcel หรือ Vault มาปน
- [ ] ทดสอบ build และ regression tests
- [ ] ตรวจ diff ก่อน commit
- [ ] push งานที่อนุญาตเฉพาะ branch `main`
- [ ] ถ้าเป็น SQL หรือ n8n ให้ระบุว่าใช้กับ Order Project ใด
