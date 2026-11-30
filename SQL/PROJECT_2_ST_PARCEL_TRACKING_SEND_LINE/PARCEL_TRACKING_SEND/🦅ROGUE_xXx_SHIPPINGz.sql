create view public."🦅ROGUE_xXx_SHIPPINGz" as
select distinct
  on (bb.upsert_key) bb.order_number_display,
  bb.upsert_key,
  p.id as parcel_row_id,
  bb.chat_link_key,
  bb.order_time_thai_label,
  bb.order_time_display,
  bb.page_name,
  bb.facebook_name,
  bb.phone,
  p.phone_number,
  bb.cod_amount,
  bb.manus_for_packer,
  bb.address_display_packer,
  p.address as parcel_address,
  bb.original,
  bb.customer_id,
  bb.recipient_id,
  bb.thread_id,
  bb.page_id,
  bb.parcel_status_emoji,
  bb.facebook_tracking_status,
  bb.facebook_tracking_sent_at,
  bb.facebook_tracking_message,
  bb.drakside_tracking_message,
  bb.message_id,
  p.tracking_number,
  p.pickup_date,
  bb.created_at
from
  "🧿BB_xXx_ORDERCONTROL" bb
  join parcels p on replace(
    replace(bb.phone, '-'::text, ''::text),
    ' '::text,
    ''::text
  ) = replace(
    replace(
      COALESCE(p.phone_number, bb.phone, ''::text),
      '-'::text,
      ''::text
    ),
    ' '::text,
    ''::text
  )
  and (
    p.pickup_date::date = bb.created_at::date
    or p.pickup_date::date = (bb.created_at + '1 day'::interval)::date
  )
  left join page_tokens_vault vault on bb.page_id = vault.page_id
where
  p.tracking_number is not null
  and p.tracking_number <> ''::text
order by
  bb.upsert_key,
  bb.created_at desc,
  p.pickup_date desc;

