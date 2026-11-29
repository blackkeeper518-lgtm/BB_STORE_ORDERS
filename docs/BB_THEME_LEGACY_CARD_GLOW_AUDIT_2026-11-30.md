# BB STORE ORDERS — รายงานตรวจสอบ Legacy Card Glow และ Theme Layer

**วันที่:** 30 พฤศจิกายน 2026  
**สถานะ:** Audit Report / พร้อมใช้เป็นงานแก้รอบถัดไป  
**ขอบเขต:** Order Control, การ์ดเก่า/ใหม่, Theme Runtime และเอฟเฟกต์ขอบเรืองแสง

---

## 1. อาการที่พบ

จากการตรวจหน้าจอและการเปรียบเทียบการ์ดที่มีอยู่เดิมกับการ์ดหรือห้องที่สร้างใหม่ พบรูปแบบสำคัญดังนี้:

1. เมื่อเข้า Order Room ครั้งแรก สีของหน้าจออาจแสดงผ่านสีหนึ่งหรือหลายสีก่อน แล้วจึงเปลี่ยนเป็นธีมม่วงที่เลือกไว้
2. การ์ดเก่าบางชุดมีขอบฟุ้งหนาและแสงซ้อนกันมากกว่าการ์ดที่สร้างใหม่
3. การ์ดหรือห้องที่สร้างใหม่แสดงขอบได้บางและสะอาดกว่า
4. อาการจึงไม่น่าจะเป็นปัญหาของธีมม่วงทั้งระบบ แต่เป็นความแตกต่างระหว่างโครงสร้าง/style รุ่นเก่ากับ runtime theme รุ่นปัจจุบัน

---

## 2. ข้อสรุปเบื้องต้น

สาเหตุที่มีน้ำหนักมากที่สุดคือ **Legacy Visual Layer ซ้อนกับ Theme Runtime Layer** ไม่ใช่การกำหนด `border-width` เพียงค่าเดียวให้หนาขึ้น

รูปแบบที่เป็นไปได้:

```text
การ์ดเก่า
= border เดิม
+ box-shadow เดิม
+ pseudo-element เดิม
+ glow จาก Order Control
+ glow จาก Theme Runtime
```

ขณะที่การ์ดใหม่อาจใช้:

```text
การ์ดใหม่
= border/token ชุดปัจจุบัน
+ glow เจ้าของเดียว
```

จึงเห็นว่าการ์ดใหม่ไม่ถูกอาการฟุ้งซ้อน แต่การ์ดเก่ายังมีเอฟเฟกต์ legacy ติดอยู่

---

## 3. หลักฐานจากโค้ดที่ตรวจพบ

### 3.1 Order Control มี visual layer เฉพาะหน้าจำนวนมาก

`client/src/index.css` มีชุดกฎเฉพาะ `.order-control-room` ที่กำหนดสีและ glow โดยตรงหลายตำแหน่ง เช่น:

- `.order-control-room::before` และ `.order-control-room::after`
- `.order-control-room .order-list-panel`
- `.order-control-room .order-detail-card`
- `.order-control-room .order-list-card`
- `.order-control-room .order-list-card-selected`
- `.order-control-room .order-list-card-latest`
- `.order-control-room .order-chat-match`
- `.order-control-room .order-safety-radar`

กฎเหล่านี้มี `box-shadow` หลายชั้น ทั้ง inset glow, outer glow, focus glow และ shadow ของ layout

### 3.2 มี pseudo-element ที่เพิ่มเส้นหรือแสงอีกชั้น

การ์ดและห้องหลายชนิดใช้ `::before` หรือ `::after` สำหรับเส้น scan, shimmer, border beam หรือ highlight ซึ่งอาจทำให้ขอบเดิมถูกมองว่าเป็นขอบหนาเมื่อซ้อนกับ theme glow

### 3.3 ระบบ Theme ของ Mobile Inbox กับ Order Control ยังไม่ใช่เจ้าของร่วมแบบเดียวกัน

ตัวแปรธีมใน Mobile Inbox ใช้กลุ่ม token เช่น `--mobile-bg`, `--mobile-surface`, `--mobile-primary`, `--mobile-accent` แต่ Order Control ยังมีสี cyan, violet และ gradient ที่เขียนเฉพาะหน้าอยู่จำนวนมาก

จึงมีความเสี่ยงที่:

```text
Theme Control Room เปลี่ยนค่า
แต่ Order Control ยังคงใช้ legacy hard-coded visual
```

### 3.4 อาการสีเด้งตอนโหลดสอดคล้องกับ Theme Flash

ลำดับที่เป็นไปได้:

```text
หน้า Order Control render
→ fallback / legacy CSS แสดงก่อน
→ runtime theme โหลด active theme
→ theme token ถูก apply
→ สีม่วงจึงปรากฏภายหลัง
```

อาการนี้เรียกเชิงเทคนิคได้ว่า theme flash หรือ FOUC ของ theme runtime

---

## 4. สิ่งที่ยังไม่ควรทำแบบเหมาเข่ง

- ห้ามลด glow ทุกหน้าเพียงเพราะการ์ดเก่าฟุ้ง
- ห้ามลบ `::before` / `::after` ทั้งระบบโดยไม่แยกว่าชั้นใดใช้เป็นสถานะ
- ห้ามเปลี่ยนสีของ Risk, Error, Success และ Current Bill ให้หายไปกับธีม
- ห้ามล้างหรือสร้างห้องใหม่เพื่อแก้ visual โดยไม่จำเป็น
- ห้ามให้การแก้ preview เปลี่ยน active theme โดยอัตโนมัติ
- ห้ามแก้ production database เพื่อ normalize visual หากปัญหาอยู่ที่ CSS/runtime

เหตุผลคือการ์ดใหม่ดูถูกต้องอยู่แล้ว การแก้ควรเจาะเฉพาะ legacy layer และลำดับการ apply theme

---

## 5. แผนแก้ที่แนะนำ

### Phase 1 — ตรวจและยืนยันต้นเหตุ

เปรียบเทียบการ์ดเก่าและใหม่ด้วย DevTools หรือ DOM snapshot:

- class list
- inline style
- computed `border`
- computed `box-shadow`
- `filter: drop-shadow`
- `::before`
- `::after`
- CSS variables ที่คำนวณได้
- parent ที่มี shadow หรือ filter

ปิดทีละชั้นเพื่อยืนยันว่าเอฟเฟกต์ใดเป็นตัวทำให้ขอบหนา

### Phase 2 — กำหนดเจ้าของเอฟเฟกต์

กำหนดกฎกลาง:

```text
Theme Token      = สีหลัก, ขอบ, glow หลัก
Component        = layout, border สถานะ และ interaction
Page             = layout ของหน้า ห้ามเติม glow ซ้ำให้การ์ด
Legacy Override  = ใช้เฉพาะเพื่อ normalize ของเก่าและต้องลบได้
```

การ์ดหนึ่งใบควรมีเจ้าของ outer glow หลักเพียงชั้นเดียว เว้นแต่เป็นเอฟเฟกต์สถานะที่ระบุชัดเจน

### Phase 3 — Normalize การ์ดเก่า

เพิ่ม class หรือ data attribute สำหรับการ์ดที่ผ่านมาตรฐาน เช่น:

```text
[data-visual-contract="v2"]
```

แล้วบังคับให้การ์ดเก่าอ่าน token กลางแทนค่า legacy โดยไม่ยุ่งกับข้อมูลออเดอร์หรือห้อง

### Phase 4 — แก้ Theme Flash

ลำดับการเปิดหน้าที่ควรเป็น:

```text
อ่าน active_theme_key
→ apply root theme token
→ ใส่ global theme class
→ render Order Control
```

หากยังโหลดธีมไม่เสร็จ ให้แสดงพื้นหลัง fallback ที่เป็นกลางและไม่ใช้สีของธีมอื่นคั่นกลาง

### Phase 5 — ปุ่มควบคุมธีม

รักษาปุ่มสองตัวใน Theme Control Room:

- **กลับไปค่าเริ่มต้น:** คืน baseline ที่ปลอดภัย
- **ใช้งานจริง:** เปลี่ยน active theme เมื่อเจ้าของยืนยันเท่านั้น

สถานะที่ควรแยก:

```text
DRAFT → PREVIEW → ACTIVE
                  ↘ ROLLBACK
```

---

## 6. เกณฑ์ยอมรับหลังแก้

- เปิด Order Control แล้วไม่เห็นสีผิดคั่นก่อนธีม active
- ธีมม่วงแสดงตั้งแต่เฟรมแรกหรือใช้ neutral loading ที่ไม่หลอกตา
- การ์ดใหม่ยังคงหน้าตาเดิมที่ถูกต้อง
- การ์ดเก่าและใหม่ใช้ visual contract เดียวกัน
- ขอบการ์ดไม่เกิด glow ซ้อนโดยไม่มีเหตุผล
- Risk / Error / Success ยังเห็นชัด
- ไม่มีการเปลี่ยนข้อมูลออเดอร์หรือประวัติจากการแก้ visual
- Theme Preview ไม่เปลี่ยน Active โดยไม่กดอนุมัติ
- กลับค่าเริ่มต้นได้
- Build และ focused tests ผ่าน

---

## 7. คำตัดสิน

อาการที่พบมีน้ำหนักว่าเป็น **ความไม่เป็นหนึ่งเดียวของ visual layer ระหว่าง legacy card, Order Control CSS และ Theme Runtime** มากกว่าจะเป็นปัญหาของธีมม่วงเอง

คำอธิบายสั้นที่สุดคือ:

> **การ์ดเก่ายังใส่เสื้อ glow หลายชั้น ส่วนการ์ดใหม่ใช้เสื้อธีมชุดเดียว**

การแก้ที่ถูกต้องคือ normalize ชั้น visual และทำให้ Theme Token กลางเป็นเจ้าของหน้าตา โดยไม่รื้อ logic แชท ออเดอร์ บิล สต๊อก หรือข้อมูลประวัติ

---

## 8. ไฟล์ที่เกี่ยวข้อง

- `client/src/pages/OrderControl.tsx`
- `client/src/pages/MobileInbox.tsx`
- `client/src/index.css`
- `client/src/styles/cyber-frames.css`
- `client/src/lib/cyber-frame.ts`
- `docs/BB_MANUS_HANDOFF.md`
- `docs/BB_MOBILE_AND_REALTIME_STOCK_PLAN_2026-11-25.md`
