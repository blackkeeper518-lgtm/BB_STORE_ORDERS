# Route evidence · 2026-12-03

Sources supplied by user:
- https://sxniplflwkdovfarfbvn.supabase.co/storage/v1/object/public/warp-images/warp/1796296439742-e080784e-a61d-4a15-8610-40361fd16754-image.png
- https://sxniplflwkdovfarfbvn.supabase.co/storage/v1/object/public/warp-images/warp/1796296484036-e8eba440-aee1-4cdd-b408-4e98a82c46d8-image.png
- https://sxniplflwkdovfarfbvn.supabase.co/storage/v1/object/public/warp-images/warp/1796296506466-cfaf625c-6c42-484e-885e-5ff5fc895533-image.png
- https://sxniplflwkdovfarfbvn.supabase.co/storage/v1/object/public/warp-images/warp/1796296588687-6059422d-c337-4786-83c1-53a1f8676f97-image.png

Observed from images:
- HERMES_ARCHIVE shows 68 records.
- SINGULARITY_xXx_EXCHANGE shows 8 records, with orange and yellow `express_send_route` rows.
- THANATOS_xXx_DEATH_NOTE shows 12 records, with black/empty-looking route markers.
- The n8n routing node visibly evaluates `{{ $json.express_send_route }}` against route values including white, blue, yellow and orange; output pane shows orange 7 items in one screenshot.
- User states the exchange/changed-order branch uses the same `express_send_route` field through the pipeline and its Telegram destination is not a separate independent order universe; the route determines where the final bill goes.
- User says the website's 68-record count appears not to include changed-order bills because the change bills have a different format and are stored in the exchange branch, even though they use the same route field and are sent through the Telegram flow.

Relevant live source:
- https://bb-store-ordersz.onrender.com/system-manual
  - Manual describes HERMES and SINGULARITY as order-core base tables, MULTIVERSE as a central view, and route colors as n8n-decided signals.
- Bill construction writes `telegram_message`; web must read n8n output rather than rebuild it.

## Gist เก่า: address/product projection

ผู้ใช้ส่ง gist วิวเก่า: https://gist.github.com/blackkeeper518-lgtm/4666dcc8015eef54431a004a4ac9b6db

Gist เดิมของ `🛰️PIONEER_xXx_CAPSULE` และ `🔸PARADOX_xXx_EXCHANGE` ดึงคอลัมน์ที่อยู่และสินค้าจำนวนมาก เช่น `address_display_packer`, `address_fibo_selected_clean`, `addressclean`, `finalAddress`, `full_address`, `short_address`, `district`, `amphoe`, `province`, `zipcode`, รวมถึง `sku`, `for_packer_st_display`, `google_for_packer`, `manus_for_packer`, `final_order_qty`, `extracted_text_qty`, `qty_display_th`, `order_fibo_product`, `final_product`, `final_display_for_packer`, `telegram_product_display` และฟิลด์ mapping สินค้าอีกหลายชุด

ข้อสังเกตสำหรับการลด projection: วิวเก่ารวมทั้งค่าที่แสดงจริงและค่าตรวจสอบ/fallback ภายในไว้ด้วยกัน จึงใช้เป็นหลักฐานว่าควรลดเหลือฟิลด์แสดงผลที่ n8n เตรียมแล้ว, ฟิลด์คีย์สินค้า และ `qty_display_th` สำหรับการนับคอต แทนการดึงชุด address/product ภายในทั้งหมดขึ้นวิวกลาง
