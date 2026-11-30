create view public."📓DEAD_xXx_NOTE" as
select
  upsert_key,
  parcel_row_id,
  chat_link_key,
  page_name,
  facebook_name,
  phone,
  phone_number,
  cod_amount,
  manus_for_packer,
  address_display_packer,
  parcel_address,
  original,
  customer_id,
  recipient_id,
  thread_id,
  page_id,
  parcel_status_emoji,
  facebook_tracking_status,
  facebook_tracking_sent_at,
  facebook_tracking_message,
  drakside_tracking_message,
  customer_latest_message,
  customer_message_time_th,
  message_id,
  tracking_number,
  pickup_date,
  created_at
from
  "🦅ROGUE_xXx_SHIPPINGz" pulse
where
  NULLIF(btrim(tracking_number), ''::text) is not null
  and (
    (
      upper(btrim(COALESCE(parcel_status_emoji, ''::text))) = any (
        array[
          '🔥SENT'::text,
          '⚡SENT'::text,
          'SENT'::text,
          'SUCCESS'::text,
          'COMPLETED'::text,
          'DELIVERED'::text,
          'SENT_TO_TELEGRAM'::text
        ]
      )
    )
    or (
      upper(
        btrim(COALESCE(facebook_tracking_status, ''::text))
      ) = any (
        array[
          '🔥SENT'::text,
          '⚡SENT'::text,
          'SENT'::text,
          'SUCCESS'::text,
          'COMPLETED'::text,
          'DELIVERED'::text,
          'SENT_TO_TELEGRAM'::text
        ]
      )
    )
  );