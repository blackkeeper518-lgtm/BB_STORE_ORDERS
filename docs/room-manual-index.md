# BB STORE · ROOM MANUAL INDEX

> แถบนำทางกลางสำหรับต่อยอดงานโดยไม่สับสนสาย

## เลือก Room

| Room | คู่มือ | หน้าที่ |
| --- | --- | --- |
| [01 · ORDER CONTROL](room-01-order-control-manual.md) | ศูนย์ควบคุมออเดอร์ | อ่านออเดอร์ที่ n8n คัดและประกอบแล้ว |
| [02 · CHAT CONTROL](room-02-chat-control-manual.md) | ศูนย์ควบคุมแชท | แยก Web Chat และ Mobile Chat |
| [03 · PARCEL RETURN](room-03-parcel-return-manual.md) | ศูนย์ติดตามพัสดุ | tracking และการจับคู่เบอร์ |
| [04 · PRIVATE VAULT / THEME CONTROL](room-04-private-vault-manual.md) | คลังส่วนตัวและศูนย์ธีม | ภาพ สคริปต์ และ Appearance/Theme |

## กฎกลางก่อนเปิดคู่มือ

ทุก Room อยู่คนละ Supabase Project/บัญชีกัน ชื่อตารางที่เหมือนกันไม่ได้หมายถึงข้อมูลชุดเดียวกัน ต้องใช้ connection, credentials และ logic ของ Room นั้นเท่านั้น

การเลือก Theme จาก Room 04 ไม่ได้เปลี่ยน Active Room ของหน้าเว็บ เช่น หน้า Order ยังเป็น `ROOM 01 · ORDER CONTROL` แม้ใช้ Theme Source จาก `ROOM 04 · PRIVATE VAULT`

## รูปแบบปุ่มในหน้าเว็บ

ปุ่มใน Header ของแต่ละหน้าให้แสดงชื่อเต็มของห้องปัจจุบัน และเปิดคู่มือด้วยลิงก์เฉพาะสาย:

```text
[ ROOM 01 · ORDER ] [ ข้อความวิ่งของห้องนี้ ] [📖 คู่มือ]
```

ลิงก์ที่แนะนำ:

```text
/system-manual#room-01-order
/system-manual#room-02-chat
/system-manual#room-03-parcel
/system-manual#room-04-private-vault
```

เมื่อกดปุ่ม ให้เปิด System Manual ที่แถบของ Room นั้น หรือเปิด Drawer ของ Room นั้นโดยตรง ไม่ควรเปิดคู่มือรวมแบบเริ่มต้นทุกครั้ง
