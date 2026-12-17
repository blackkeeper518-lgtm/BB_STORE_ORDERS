# ดัชนี SQL ตาม ROOM

ไฟล์นี้ชี้ตำแหน่ง SQL ที่จัดตามเจ้าของฟีเจอร์ใน repository ห้องต่าง ๆ โดยไฟล์ฐานข้อมูลเดิมและ Supabase migrations ยังคงอยู่ที่เส้นทางเดิมเพื่อคง compatibility กับเครื่องมือ deploy

| Room | ขอบเขต | ตำแหน่ง SQL |
|---|---|---|
| Room 1 — Order | คำสั่งและสถานะการแพ็ก | [`ROOM_01_ORDER/SQL/`](./ROOM_01_ORDER/SQL/) รวมถึง [`20261207_create_order_packing_status.sql`](./ROOM_01_ORDER/SQL/20261207_create_order_packing_status.sql) |
| Room 2 — Mobile Chat & Stock | แชทมือถือ, order inbox, ตัดสต๊อก, สินค้าขายดี | [`ROOM_02_CHAT/SQL/`](./ROOM_02_CHAT/SQL/) — ดู [README ของ Room 2](./ROOM_02_CHAT/SQL/README.md) สำหรับ target database และข้อควรระวัง |
| Room 3 — Parcel | งานเลขพัสดุและแจ้งกลับ | [`ROOM_03_PARCEL/SQL/`](./ROOM_03_PARCEL/SQL/) |
| Room 4 — Vault/Product | SQL คลังเดิมของ Vault และ product master | [`ROOM_04_VAULT_PRODUCT/SQL/`](./ROOM_04_VAULT_PRODUCT/SQL/) และแหล่งเดิมใต้ [`SQL/PROJECT_4_ROOM4/`](./SQL/PROJECT_4_ROOM4/) |
| Room 5 — Project | assets ของ Room 5 | [`ROOM_05_PROJECT/SQL/`](./ROOM_05_PROJECT/SQL/) รวมถึง [`20261208_room5_assets.sql`](./ROOM_05_PROJECT/SQL/20261208_room5_assets.sql) |

สำเนา SQL ใต้ `ROOM_*/SQL/` จัดตามเจ้าของฟีเจอร์ ไม่ได้หมายความว่าทุกไฟล์ใช้ Supabase project เดียวกัน ให้ยึด database target ที่ระบุในหัวไฟล์และ README ของแต่ละห้อง และอย่ารันทุกไฟล์เป็นชุดเดียวโดยไม่ตรวจ dependency ก่อน การรวบรวมนี้ไม่รัน SQL กับ Supabase