# BB STORE · SYSTEM ROOM / TABLE MAP

> เอกสารตั้งต้นก่อนเริ่มงานทุกครั้ง**กฎสูงสุด:** ทั้ง 4 Room อยู่คนละ Supabase Project/บัญชีกัน ชื่อตารางที่เหมือนกันไม่ได้หมายถึงข้อมูลชุดเดียวกัน ห้ามย้าย logic ข้ามสายหรือเดา credentials เอง

## 1. Central configuration map

| Room | Lane key | Supabase Project | หน้าที่หลัก | ตารางหลัก | สิทธิ์หน้าเว็บ |
| --- | --- | --- | --- | --- | --- |
| ROOM 01 · ORDER | `main` / `order` | Order Supabase Project | ออเดอร์ สินค้า สี ราคา mapping และ stock | `🗝️HERMES_ARCHIVE`, `🌀SINGULARITY_xXx_EXCHANGE`, `🛒product_master`, `inventory`, `product_aliases` | อ่านเป็นหลัก; การตัด stock ใช้ logic ฝั่งที่กำหนดเท่านั้น |
| ROOM 02 · CHAT | `chat` | Chat Supabase Project | ข้อความลูกค้า/เพจและ inbox | `Cust_Chat⭐BINARY_xXx_STAR`, `Pg_Chat⭐BINARY_xXx_STAR`, `🌠BINARY_xXx_MATRIX` | อ่านแชท; การเขียนข้อความผ่าน n8n/API ที่กำหนด |
| ROOM 03 · PARCEL | `parcel` | Parcel/Tracking Supabase Project | พัสดุ เลขติดตาม และการจับคู่เบอร์ | `parcels`, `🦅ROGUE_xXx_SHIPPINGz`, `📓DEAD_xXx_NOTE` | อ่านเป็นหลัก; n8n เป็นเจ้าของการนำเข้าข้อมูล |
| ROOM 04 · PRIVATE VAULT | `vault` | Vault Supabase Project | ภาพ สคริปต์ บทความ และ assets | `sales_script_cards`, Storage bucket `sales-script-images` | อ่าน/เขียนตาม policy ของ Vault |

### Configuration contract

```
main   → ORDER_SUPABASE_URL / ORDER_SUPABASE_SERVICE_ROLE_KEY (server only)
chat   → CHAT_SUPABASE_URL / CHAT_SUPABASE_SERVICE_ROLE_KEY (server only)
parcel → PARCEL_SUPABASE_URL / PARCEL_SUPABASE_SERVICE_ROLE_KEY (server only)
vault  → VITE_VAULT_SUPABASE_URL / VITE_VAULT_SUPABASE_ANON_KEY (browser-safe key only)
```

ชื่อ environment variable อาจถูก map ผ่าน UI ใน Secret Gallery แต่ต้องรักษาความหมายของ lane เดิมเสมอ ห้ามใช้ URL/key ของ Room อื่นแทนกันเพียงเพราะชื่อตารางเหมือนกัน

## 2. กฎ `🛒product_master`

`🛒product_master` เป็นชื่อมาตรฐานของศูนย์กลางสินค้าใน Project ที่เป็นเจ้าของข้อมูล ไม่ต้องเปลี่ยนชื่อเป็น `product_master_01`, `product_master_03` หรือ `product_master_04` เพื่อแก้ปัญหาชื่อซ้ำ เพราะแต่ละ Room อยู่คนละ Project อยู่แล้ว

```
ชื่อโต๊ะเหมือนกันได้
Project ต่างกัน
หน้าที่ต่างกัน
ต้องใช้ connection ของ Room ตัวเอง
```

สาย Order กำลังปรับให้เบาและ logic ลงตัวแล้ว จึงห้ามรื้อ query หลักเพียงเพื่อเปลี่ยนชื่อโต๊ะ ให้เลือกคอลัมน์เท่าที่จำเป็นแทน เช่น LED อ่านเฉพาะข้อมูลสินค้า/สถานะที่ต้องใช้จาก `🛒product_master` ใน Room 01 และไม่ไปคำนวณซ้ำจากออเดอร์หรือประวัติ `GENESIS`

## 3. Chat contract

```
Cust_Chat⭐BINARY_xXx_STAR = ฝั่งลูกค้า
Pg_Chat⭐BINARY_xXx_STAR   = ฝั่งเพจ
```

ฟิลด์สรุปต้องอ่านเป็นคู่ของตัวเอง:

```
customer_latest_message + customer_message_time_th
page_latest_message     + page_message_time_th
```

ถ้า n8n หลาย Flow เขียนแยกเวลากัน ให้แต่ละ Flow PATCH เฉพาะฟิลด์ที่ตัวเองรับผิดชอบ ห้ามส่งค่าอีกฝั่งเป็น `null` ไปทับข้อมูลเดิม

```
chat_link_key = คีย์ห้อง ไม่ใช่คีย์ข้อความ
message_id    = คีย์ข้อความจากผู้ให้บริการ
message_row_id = primary key ของแถวข้อความ (ถ้าใช้ append-only history)
```

ข้อความใหม่ต้องใช้ `POST/INSERT` หากต้องแก้ข้อความเดิมให้กรองด้วย `message_id` ไม่ใช่ `chat_link_key`

## 4. Parcel contract

`parcels` อยู่ใน ROOM 03 เท่านั้น ฟิลด์ที่จะเขียนต้องมีอยู่จริงใน schema ของ Project นี้ก่อนส่งจาก n8n หากเจอ `PGRST204` ให้ตรวจชื่อคอลัมน์ใน Parcel Project ห้ามเดาชื่อจาก Room Order หรือ Room Chat

## 5. Private Vault contract

```
Table:  sales_script_cards
Bucket: sales-script-images
```

ทั้งสองชื่อนี้ล็อกตายตัวใน Private Vault ห้ามเปลี่ยนตามชื่อ table ของ Room อื่น

## 6. Checklist ก่อนเริ่มงานต่อ

- [ ] ระบุ Room ที่กำลังแก้

- [ ] ระบุ Supabase Project ของ Room นั้น

- [ ] ตรวจ lane/config ที่โค้ดเรียกใช้

- [ ] ตรวจ schema จริงของโต๊ะก่อนเพิ่มฟิลด์หรือ query

- [ ] เลือกอ่านเฉพาะคอลัมน์ที่จำเป็น

- [ ] ห้ามย้าย logic ไป Room อื่นโดยอาศัยชื่อโต๊ะที่เหมือนกัน

- [ ] ทดสอบ build และ regression test

- [ ] push เฉพาะ branch `main`

- [ ] ถ้าเป็น SQL หรือ n8n ให้ระบุว่าต้องรัน/นำเข้าใน Project ใด

## 7. Change log

- 2026-12-03: เพิ่มแผนที่กลาง Room/Table, lane config, product master contract, chat contract และ checklist สำหรับการต่อยอดระบบ

