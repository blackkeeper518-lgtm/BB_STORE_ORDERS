
create view public."⛩️VOID_xXx_GATEWAYz" as
select distinct on (pulse.upsert_key)
  pulse.upsert_key,
 pulse.parcel_row_id,
 pulse.chat_link_key,
 pulse.page_name,
 pulse.facebook_name,
 pulse.phone,
 pulse.phone_number,
 pulse.cod_amount,
 pulse.manus_for_packer,
 pulse.address_display_packer,
 pulse.parcel_address,
 pulse.original,
 pulse.customer_id,
 pulse.recipient_id,
 pulse.thread_id,
 pulse.page_id,
 pulse.parcel_status_emoji,
 pulse.facebook_tracking_status,
 pulse.facebook_tracking_sent_at,
 pulse.facebook_tracking_message,
 pulse.drakside_tracking_message,
 pulse.message_id,
 pulse.tracking_number,
 pulse.pickup_date,
  page_map.access_token,
  pulse.created_at
from public."🦅ROGUE_xXx_SHIPPINGz" pulse
left join public.page_tokens_vault page_map
  on page_map.page_id = pulse.page_id
where nullif(btrim(pulse.tracking_number), '') is not null
  and nullif(btrim(page_map.access_token), '') is not null

  -- ยังไม่ส่งเท่านั้น
  and upper(
    btrim(coalesce(pulse.facebook_tracking_status, ''))
  ) not in (
    '🔥SENT',
    '⚡SENT',
    'SENT',
    'SUCCESS',
    'COMPLETED',
    'DELIVERED',
    'SENT_TO_TELEGRAM'
  )
  and upper(
    btrim(coalesce(pulse.parcel_status_emoji, ''))
  ) not in (
    '🔥SENT',
    '⚡SENT',
    'SENT',
    'SUCCESS',
    'COMPLETED',
    'DELIVERED',
    'SENT_TO_TELEGRAM'
  )

order by
  pulse.upsert_key,
  pulse.created_at desc nulls last;