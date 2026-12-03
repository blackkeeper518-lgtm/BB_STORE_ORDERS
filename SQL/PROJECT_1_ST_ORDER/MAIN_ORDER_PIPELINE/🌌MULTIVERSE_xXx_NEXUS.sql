BEGIN;

-- ROOM 01 canonical read view.
-- This view stages the prepared source rows for ROOM 01.
-- Route/color selection is handled by the downstream logic, not duplicated here.
-- n8n has already prepared the order and bill; the web reads the result.
DROP VIEW IF EXISTS public."🌌MULTIVERSE_xXx_NEXUS";

CREATE VIEW public."🌌MULTIVERSE_xXx_NEXUS" (
  "upsert_key",
  "source_table",
  "express_send_route",
  "chat_link_key",
  "threadId",
  "order_date",
  "order_time",
  "order_time_display",
  "page_id",
  "page_name",
  "order_number",
  "order_number_display",
  "cod_amount",
  "expected_cod",
  "customer_name",
  "facebook_name",
  "phone",
  "extracted_phone",
  "sku",
  "address_display_packer",
  "final_address_for_bill",
  "address_fibo_selected_clean",
  "district",
  "amphoe",
  "province",
  "zipcode",
  "shipping_carrier",
  "original",
  "product_map_primary",
  "master_sku",
  "category",
  "telegram_product_display",
  "qty_display_th",
  "telegram_message",
  "telegram_copy_text",
  "customer_change_summary",
  "customer_quantity_previous",
  "customer_quantity_current",
  "telegram_message_web",
  "telegram_change_alert_web",
  "telegram_change_alert",
  "pre_save_change_group_key",
  "customer_change_audit_group_key",
  "delivery_status",
  "sent_at",
  "telegram_status",
  "telegram_sent",
  "delivery_state",
  "telegram_sent_at",
  "audit_flags",
  "raw_text",
  "mapping_status",
  "stock_notice",
  "risk_header_override_active",
  "risk_header_override"
) AS
SELECT
  o."upsert_key",
  '🗝️HERMES_ARCHIVE'::text,
  o."express_send_route",
  o."chat_link_key",
  o."threadId",
  o."order_date",
  o."order_time",
  o."order_time_display",
  o."page_id",
  o."page_name",
  o."order_number",
  o."order_number_display",
  o."cod_amount",
  o."expected_cod",
  o."customer_name",
  o."facebook_name",
  o."phone",
  o."extracted_phone",
  o."sku",
  o."address_display_packer",
  o."final_address_for_bill",
  o."address_fibo_selected_clean",
  o."district",
  o."amphoe",
  o."province",
  o."zipcode",
  o."shipping_carrier",
  o."original",
  o."product_map_primary",
  o."master_sku",
  pm_header."category",
  o."telegram_product_display",
  o."qty_display_th",
  o."telegram_message",
  o."telegram_copy_text",
  o."customer_change_summary",
  o."customer_quantity_previous",
  o."customer_quantity_current",
  o."telegram_message_web",
  o."telegram_change_alert_web",
  o."telegram_change_alert",
  o."pre_save_change_group_key",
  o."customer_change_audit_group_key",
  o."delivery_status",
  o."sent_at",
  o."telegram_status",
  o."telegram_sent",
  o."delivery_state",
  o."telegram_sent_at",
  o."audit_flags",
  o."raw_text",
  o."mapping_status",
  pm_header."stock_notice",
  to_jsonb(o) ->> 'risk_header_override_active',
  to_jsonb(o) ->> 'risk_header_override'
FROM public."🗝️HERMES_ARCHIVE" AS o
LEFT JOIN LATERAL (
  SELECT
    string_agg(
      DISTINCT NULLIF(btrim(pm."category"), ''::text),
      E'\n'::text
      ORDER BY NULLIF(btrim(pm."category"), ''::text)
    ) AS "category",
    string_agg(
      DISTINCT NULLIF(btrim(pm."stock_notice"), ''::text),
      E'\n'::text
      ORDER BY NULLIF(btrim(pm."stock_notice"), ''::text)
    ) AS "stock_notice"
  FROM public."🛒product_master_01" AS pm
  CROSS JOIN LATERAL regexp_split_to_table(
    upper(
      concat_ws(
        ' '::text,
        NULLIF(btrim(o."sku"), ''::text),
        NULLIF(btrim(o."product_map_primary"), ''::text),
        NULLIF(btrim(o."master_sku"), ''::text),
        NULLIF(btrim(o."telegram_product_display"), ''::text)
      )
    ),
    '[^A-Z0-9_]+'::text
  ) AS sku_token(value)
  WHERE NULLIF(btrim(pm."master_sku"), ''::text) IS NOT NULL
    AND sku_token.value = upper(btrim(pm."master_sku"))
) AS pm_header ON true;

COMMIT;
