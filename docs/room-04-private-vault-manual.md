# ROOM 04 · PRIVATE VAULT / THEME CONTROL

> คลังภาพ สคริปต์ บทความ assets ส่วนตัว และศูนย์ควบคุมธีมของ BB STORE

> **สถานะปัจจุบัน: THEME FREEZE** — ห้ามแก้ไข ลบ ย้าย หรือ refactor ไฟล์ Theme/Appearance และห้ามเปลี่ยนธีมที่ใช้งานอยู่ จนกว่าจะได้รับอนุญาตจากเจ้าของระบบโดยตรง

## ROOM NAVIGATION

[01 · ORDER](room-01-order-control-manual.md) · [02 · CHAT](room-02-chat-control-manual.md) · [03 · PARCEL](room-03-parcel-return-manual.md) · [04 · PRIVATE VAULT / THEME](room-04-private-vault-manual.md)

## 1. ภารกิจของห้อง

ROOM 04 · PRIVATE VAULT คือพื้นที่เก็บภาพ สคริปต์ บทความ และทรัพยากรการขายส่วนตัว รูปแบบการใช้งานคล้ายตาราง Notion และรองรับการเปิดดู คัดลอก และนำ asset ไปใช้ในงานที่ได้รับอนุญาต

หน้าที่หลัก:

- เก็บภาพและ URL ภาพ
- เก็บสคริปต์การขายแบบยาว
- จัดหมวดหมู่บทความและ marketing assets
- เปิดดูและคัดลอกข้อความหรือภาพได้สะดวก
- แยกข้อมูลส่วนตัวออกจาก Order, Chat และ Parcel
- เป็นศูนย์กลางสำหรับทดลองและควบคุม Theme/Appearance ของห้องที่ได้รับอนุญาต

## 2. กฎ Theme Control และไฟล์ที่เกี่ยวข้อง

Room 04 เป็นเจ้าของระบบ Theme Lab แต่ธีมที่เลือกใช้กับหน้าอื่นต้องไม่เปลี่ยนชื่อหรือหมายเลข Room ที่กำลังเปิดอยู่ เช่น หน้า Order ยังต้องแสดง `ROOM 01 · ORDER` แม้จะใช้ธีมที่มาจาก Room 04

### ไฟล์ Theme ที่เกี่ยวข้องใน repository จริง

| ไฟล์ | หน้าที่ | สถานะ |
| --- | --- | --- |
| `client/src/pages/SecretGallery.tsx` | หน้าทดลองกรอบการ์ด, Theme Lab, เลือกห้องปลายทาง และปุ่มบันทึก | **ห้ามแตะช่วง Freeze** |
| `client/src/lib/theme-lab.ts` | สัญญา/การอ่าน/บันทึกค่าธีมและรายชื่อห้องปลายทาง | **ห้ามแตะช่วง Freeze** |
| `client/src/lib/theme-lab.test.ts` | ทดสอบ contract ของ Theme Lab | **ห้ามลบหรือข้าม test** |
| `client/src/lib/appearance-control.ts` | logic กลางของ Appearance Control | **ห้ามแตะช่วง Freeze** |
| `client/src/pages/AppearanceControlRoom.tsx` | หน้าควบคุม Appearance ที่เชื่อมกับระบบธีม | **ห้ามแตะช่วง Freeze** |
| `client/src/contexts/GlobalThemeRuntime.tsx` | runtime ที่ฉีด/ใช้ธีมระดับแอป | **ห้ามแตะช่วง Freeze** |
| `client/src/index.css` | global CSS, ตัวแปรสี, animation และ selector ของกรอบการ์ด | **ห้ามแตะช่วง Freeze** |
| `client/src/components/DashboardLayout.tsx` | layout กลางที่อาจได้รับผลจาก theme runtime | **ห้ามแตะเพื่อแก้ธีมโดยตรง** |
| `client/src/pages/SystemManual.tsx` | หน้าแสดงคู่มือและลิงก์เข้าคู่มือแต่ละ Room | **แก้ได้เฉพาะเมื่อได้รับอนุญาต** |

> รายชื่อข้างต้นอ้างอิงจาก repository จริง ไม่ใช่ให้สร้างไฟล์ใหม่ตามชื่อ หากไฟล์หายหรือ import ไม่ตรง ให้หยุดตรวจ branch และ commit ก่อน ห้ามสร้างไฟล์ทดแทนเองในช่วง Freeze

### สิ่งที่ห้ามทำตอน Theme Freeze

- ห้ามแก้ `SecretGallery.tsx`, `theme-lab.ts`, `appearance-control.ts`, `GlobalThemeRuntime.tsx` หรือ `index.css`
- ห้ามเปลี่ยน selector ของการ์ดหรือชื่อ key ที่ธีมบันทึกไว้
- ห้ามเปลี่ยนรายชื่อห้องปลายทางหรือเอาธีมไปใช้กับทุกห้องโดยอัตโนมัติ
- ห้ามลบ CSS ตัวอย่าง, ปุ่มบันทึก, localStorage key หรือ migration/test ของ Theme Lab
- ห้ามแก้ชื่อ `ROOM 01` ถึง `ROOM 04` เพื่อให้สอดคล้องกับชื่อธีม
- ห้ามย้าย logic Theme ไปไว้ใน Order, Chat หรือ Parcel เพื่อลัดขั้นตอน
- ห้าม deploy หรือ push การเปลี่ยนแปลงด้าน Theme โดยไม่มีการอนุญาตและการตรวจ diff

### วิธีขอแก้ไขในอนาคต

ก่อนแก้ Theme ต้องระบุไฟล์ที่จะเปลี่ยน ห้องปลายทาง ผลกระทบ และวิธี rollback ให้ครบ จากนั้นค่อยแก้ใน branch แยก ทดสอบ build และ Theme Lab test ก่อนขออนุมัติ merge เข้า `main`

## 3. Lane และแหล่งข้อมูล

- Room: `ROOM 04 · PRIVATE VAULT`
- Lane: `vault`
- Project: Vault Supabase Project เท่านั้น
- หน้าที่: ภาพ สคริปต์ บทความ และ assets

### Environment contract

```text
VITE_VAULT_SUPABASE_URL
VITE_VAULT_SUPABASE_ANON_KEY   # browser-safe key เท่านั้น
```

ห้ามใช้ service role key ใน browser หากมีงาน server-side ให้เก็บ credential ไว้ฝั่ง server ตาม policy

## 4. ตารางและ Storage ที่ล็อกไว้

```text
Table:  sales_script_cards
Bucket: sales-script-images
```

ทั้งสองชื่อนี้เป็น contract ของ Private Vault ห้ามเปลี่ยนตามชื่อโต๊ะของ Room อื่น

` sales_script_cards ` ใช้เก็บ metadata และเนื้อหาของการ์ด เช่น ชื่อ หมวดหมู่ สคริปต์ URL ภาพ และข้อมูลการจัดเรียงตาม schema จริงของ Project

Bucket `sales-script-images` ใช้เก็บไฟล์ภาพตาม policy ของ Storage ต้องตรวจ path และ public/private setting จริงก่อนนำ URL ไปแสดง

## 5. กฎข้อมูลและการใช้งาน

- เก็บภาพและสคริปต์เป็น asset ของ Vault ไม่ปนกับออเดอร์หรือแชท
- รองรับการวาง URL ภาพ หาก URL นั้นเข้าถึงได้และ policy อนุญาต
- ตรวจชนิดไฟล์ ขนาดไฟล์ และ path ก่อน upload
- URL ที่แสดงในหน้าเว็บต้องมาจาก bucket หรือแหล่งที่ได้รับอนุญาต
- การคัดลอกสคริปต์ควรคัดลอกข้อความทั้งหมดตามการ์ด ไม่ตัดทอนโดยไม่แจ้ง
- การลบหรือแก้ไข asset ต้องอยู่ภายใต้ policy ของ Vault
- หากเพิ่มหมวดบทความหรือฟิลด์ใหม่ ให้ตรวจ schema จริงก่อนแก้หน้าเว็บ

## 6. สิทธิ์

### อ่านได้

- การ์ดสคริปต์ที่ policy อนุญาต
- ภาพและ URL จาก bucket ที่อนุญาต
- หมวดหมู่และ metadata ของ asset

### เขียนได้

- สร้างหรือแก้ไขการ์ดใน `sales_script_cards` ตาม policy
- อัปโหลดหรือลบภาพใน `sales-script-images` ตาม policy
- อัปเดต metadata ที่หน้าเว็บรองรับ

### ห้าม

- ใช้ credentials ของ Room 01, 02 หรือ 03
- เก็บข้อมูลลูกค้าหรือสถานะออเดอร์เป็นข้อมูลหลักใน Vault
- เปิดเผย token หรือ service role key ในหน้าเว็บ
- เปลี่ยนชื่อ table/bucket เพื่อให้เหมือน Room อื่น

## 7. Data flow

```text
User upload / paste image URL / script
  ↓
Private Vault UI
  ↓
sales-script-images + sales_script_cards
  ↓
Card grid / copy script / preview image
```

## 8. แนวทาง UI

- ใช้การ์ดที่ปรับขนาดได้และไม่บีบสคริปต์ยาวจนอ่านยาก
- แยกปุ่ม Preview, Copy Script, Copy Image URL และ Delete ให้ชัด
- แสดงสถานะบันทึกสำเร็จหรือผิดพลาดอย่างชัดเจน
- หากมีการเลือก Theme จาก Vault ให้แยกคำว่า `THEME SOURCE: ROOM 04 · PRIVATE VAULT` ออกจาก Room ที่ผู้ใช้กำลังเปิดอยู่
- ห้ามทำให้การใช้ธีมจาก Room 04 ทำให้หน้าห้องอื่นแสดงเป็น Room 04

## 9. ไฟล์และการตั้งค่าที่เกี่ยวข้อง

- หน้า Private Vault / Script Atelier ตามเส้นทางจริงของแอป
- `sales_script_cards` — ตารางข้อมูลการ์ด
- `sales-script-images` — Storage bucket
- `docs/system-room-table-map.md` — แผนที่รวมของทั้ง 4 Room

ก่อนอ้างชื่อไฟล์ component ให้ตรวจ path จริงใน repository เพราะชื่อหน้าอาจเปลี่ยนตาม branch หรือการจัดโครงสร้างล่าสุด

## 10. Checklist ก่อนแก้ไข

- [ ] ยืนยันว่าเป็น ROOM 04 · PRIVATE VAULT
- [ ] ตรวจสถานะ Theme Freeze ก่อนแตะไฟล์ใด ๆ
- [ ] ถ้าเป็นงาน Theme ต้องได้รับอนุญาตจากเจ้าของระบบก่อน
- [ ] ใช้ Vault Project และ lane `vault`
- [ ] ตรวจ `sales_script_cards` ใน schema จริง
- [ ] ตรวจ bucket `sales-script-images`
- [ ] ตรวจ Storage policy ก่อน upload/delete
- [ ] ไม่ใส่ service role key ใน browser
- [ ] ทดสอบการวาง URL และการอัปโหลดภาพ
- [ ] ทดสอบ Copy Script ทั้งข้อความ
- [ ] ตรวจสถานะบันทึกและ error state
- [ ] ไม่ย้ายข้อมูล Order, Chat หรือ Parcel มาปน
- [ ] ถ้าแก้ Theme ต้องทำ branch แยกและแนบรายการไฟล์ที่เปลี่ยน
