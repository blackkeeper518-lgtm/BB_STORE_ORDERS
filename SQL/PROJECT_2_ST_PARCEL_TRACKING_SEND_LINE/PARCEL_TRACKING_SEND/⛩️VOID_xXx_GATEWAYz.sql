create view public."⛩️VOID_xXx_GATEWAYz"
with
  (security_invoker = on) as
select
  pulse.upsert_key,
  pulse.parcel_row_id,
  pulse.chat_link_key,
  pulse.express_send_route,
  pulse.facebook_name,
  pulse.thread_id,
  pulse.time_th,
  pulse.customer_id,
  pulse.order_date,
  pulse.order_time,
  pulse.order_time_display,
  pulse.page_id,
  pulse.page_name,
  pulse.order_number,
  pulse.phone,
  pulse.phone_number,
  pulse.extracted_phone,
  pulse.original,
  pulse.message_id,
  pulse.customer_latest_message,
  pulse.customer_message_time_th,
  pulse.customer_message_text,
  pulse.page_latest_message,
  pulse.page_message_time_th,
  pulse.page_message_text,
  pulse.cod_amount,
  pulse.parcel_address,
  pulse.parcel_status_emoji,
  pulse.facebook_tracking_status,
  pulse.facebook_tracking_sent_at,
  pulse.facebook_tracking_message,
  pulse.drakside_tracking_message,
  pulse.tracking_number,
  pulse.pickup_date,
  page_map.access_token
from
  "🦅ROGUE_xXx_SHIPPINGz" pulse
  left join page_tokens_vault page_map on page_map.page_id = pulse.page_id
where
  NULLIF(btrim(pulse.tracking_number), ''::text) is not null
  and NULLIF(btrim(page_map.access_token), ''::text) is not null
  and upper(
    btrim(
      COALESCE(pulse.facebook_tracking_status, ''::text)
    )
  ) <> '⚡SENT'::text
  and strpos(
    COALESCE(pulse.facebook_tracking_message, ''::text),
    '📌📣'::text
  ) = 0
order by
  pulse.upsert_key,
  pulse.order_time desc nulls last,
  pulse.pickup_date desc nulls last;