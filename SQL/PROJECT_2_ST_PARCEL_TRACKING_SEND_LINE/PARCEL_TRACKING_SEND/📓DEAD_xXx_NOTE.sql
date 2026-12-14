create view public."📓DEAD_xXx_NOTE" as
select
  upsert_key,
  chat_link_key,
  express_send_route,
  parcel_status_emoji,
  facebook_name,
  "threadId",
  time_th,
  customer_id,
  order_date,
  order_time,
  order_time_display,
  order_time_source,
  page_id,
  page_name,
  order_number,
  phone,
  extracted_phone,
  original,
  message_id,
  customer_latest_message,
  customer_message_time_th,
  customer_message_text,
  page_latest_message,
  page_message_time_th,
  page_message_text,
  facebook_tracking_message,
  drakside_tracking_message,
  cod_amount,
  facebook_tracking_status,
  facebook_tracking_sent_at,
  access_token,
  created_at
from
  "xXx_🧿RDERCONTROL_xXx" ord
where
  NULLIF(btrim(facebook_tracking_message), ''::text) is not null
  and POSITION(('📌📣'::text) in (facebook_tracking_message)) > 0;