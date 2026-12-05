DROP VIEW IF EXISTS public."🔸PARADOX_xXx_EXCHANGE";

CREATE VIEW public."🔸PARADOX_xXx_EXCHANGE"
AS
SELECT
  s."upsert_key",
  '🌀SINGULARITY_xXx_EXCHANGE'::text AS "source_table",
  s."express_send_route",
  s."chat_link_key",
  s."threadId",
  s."order_date",
  s."order_time",
  s."order_time_display",
  s."page_id",
  s."page_name",
  s."order_number",
  s."order_number_display",
  s."cod_amount",
  s."expected_cod",
  s."customer_name",
  s."facebook_name",
  s."phone",
  s."extracted_phone",
  s."sku",
  s."address_display_packer",
  s."final_address_for_bill",
  s."address_fibo_selected_clean",
  s."district",
  s."amphoe",
  s."province",
  s."zipcode",
  s."shipping_carrier",
  s."original",
  s."product_map_primary",
  s."master_sku",
  s."telegram_product_display",
  s."qty_display_th",
  s."telegram_message",
  s."telegram_copy_text",
  s."customer_change_summary",
  s."customer_quantity_previous",
  s."customer_quantity_current",
  s."telegram_message_web",
  s."telegram_change_alert_web",
  s."telegram_change_alert",
  s."pre_save_change_group_key",
  s."customer_change_audit_group_key",
  s."delivery_status",
  s."sent_at",
  s."telegram_status",
  s."telegram_sent_at",
  s."audit_flags",
  s."raw_text",
  s."mapping_status"
FROM public."🌀SINGULARITY_xXx_EXCHANGE" AS s
WHERE btrim(COALESCE(s."express_send_route", ''::text)) = '🟠'::text
  AND (
    lower(btrim(COALESCE(s."telegram_sent", ''::text))) = ANY (
      ARRAY['true'::text, 't'::text, '1'::text, 'yes'::text]
    )
    OR upper(btrim(COALESCE(s."telegram_status", ''::text))) = ANY (
      ARRAY[
        'SENT'::text,
        'DELIVERED'::text,
        'SENT_TO_TELEGRAM'::text
      ]
    )
    OR upper(btrim(COALESCE(s."delivery_status", ''::text))) = ANY (
      ARRAY[
        'SENT'::text,
        'DELIVERED'::text,
        'SENT_TO_TELEGRAM'::text
      ]
    )
    OR upper(btrim(COALESCE(s."delivery_state", ''::text))) = ANY (
      ARRAY[
        '🔥SENT'::text,
        'SENT'::text,
        'DELIVERED'::text,
        'SENT_TO_TELEGRAM'::text
      ]
    )
  );
