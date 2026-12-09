create table public.parcels (
   id bigserial not null,
  pickup_date text null,
  tracking_number text not null,
  consignee text null,
  phone_number text null,
  address text null,
  cod_amount text null,
  order_phone text null,
  order_number text null,
  delivery_status text null,
  sent_at text null,
  upsert_key text null,
  recipient_id text null,
  facebook_tracking_status text null,
  facebook_tracking_sent_at text null,
  message_id text null,
  portal_key text null,
  page_name text null,
  parcel_status_emoji text null,
  facebook_tracking_message text null,
  drakside_tracking_message text null,
  chat_link_key text null,
  bkk_cutoff_route text null,
  phone_candidates jsonb null,
  matched_phone text null,
  page_id text null,
  fb_tracking_message_for_web text null,
  ds_tracking_message_for_web text null,
  order_time_display text null,
  recipient_name text null,
  chat_age_hours text null,
  send_facebook_route text null,
  source_lane text null,
  constraint parcels_pkey primary key (tracking_number),
  constraint parcels_id_key unique (id)
) TABLESPACE pg_default;

create index IF not exists parcels_phone_number_idx on public.parcels using btree (phone_number) TABLESPACE pg_default;

-- กติกาหลักของสายส่งเลข: มี sent_at แล้วถือว่าส่งเลขสำเร็จเสมอ
UPDATE public.parcels
SET parcel_status_emoji = '⚡SENT'
WHERE NULLIF(btrim(sent_at), '') IS NOT NULL
  AND COALESCE(btrim(parcel_status_emoji), '') <> '⚡SENT';

CREATE OR REPLACE FUNCTION public.enforce_parcel_sent_status()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NULLIF(btrim(NEW.sent_at), '') IS NOT NULL THEN
    NEW.parcel_status_emoji := '⚡SENT';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS parcels_sent_status_guard ON public.parcels;
CREATE TRIGGER parcels_sent_status_guard
BEFORE INSERT OR UPDATE OF sent_at ON public.parcels
FOR EACH ROW
EXECUTE FUNCTION public.enforce_parcel_sent_status();



create view public."🦅ROGUE_xXx_SHIPPINGz"
with
  (security_invoker = on) as
select distinct
  on (bb.upsert_key) bb.upsert_key,
  p.id as parcel_row_id,
  bb.chat_link_key,
  bb.express_send_route,
  bb.facebook_name,
  bb."threadId" as thread_id,
  bb.time_th,
  bb.customer_id,
  bb.order_date,
  bb.order_time,
  bb.order_time_display,
  bb.page_id,
  bb.page_name,
  bb.order_number,
  bb.phone,
  p.phone_number,
  bb.extracted_phone,
  bb.original,
  bb.message_id,
  bb.customer_latest_message,
  bb.customer_message_time_th,
  bb.customer_message_text,
  bb.page_latest_message,
  bb.page_message_time_th,
  bb.page_message_text,
  bb.cod_amount,
  p.address as parcel_address,
  COALESCE(
    NULLIF(btrim(p.parcel_status_emoji), ''::text),
    NULLIF(btrim(bb.parcel_status_emoji), ''::text)
  ) as parcel_status_emoji,
  COALESCE(
    NULLIF(btrim(p.facebook_tracking_status), ''::text),
    NULLIF(btrim(bb.facebook_tracking_status), ''::text)
  ) as facebook_tracking_status,
  COALESCE(
    NULLIF(
      btrim(p.facebook_tracking_sent_at),
      ''::text
    ),
    NULLIF(btrim(bb.facebook_tracking_sent_at::text), ''::text)
  ) as facebook_tracking_sent_at,
  COALESCE(
    NULLIF(btrim(p.facebook_tracking_message), ''::text),
    NULLIF(btrim(bb.facebook_tracking_message), ''::text)
  ) as facebook_tracking_message,
  COALESCE(
    NULLIF(btrim(p.drakside_tracking_message), ''::text),
    NULLIF(btrim(bb.drakside_tracking_message), ''::text)
  ) as drakside_tracking_message,
  p.tracking_number,
  p.pickup_date,
  p.sent_at as sent_at
from
  "xXx_🧿RDERCONTROL_xXx" bb
  cross join lateral (
    select
      make_timestamptz(
        case
          when split_part(
            TRIM(
              both
              from
                bb.order_time_display
            ),
            ' '::text,
            1
          ) ~ '^\d{1,2}/\d{1,2}/\d{2}$'::text then 1957 + split_part(
            split_part(
              TRIM(
                both
                from
                  bb.order_time_display
              ),
              ' '::text,
              1
            ),
            '/'::text,
            3
          )::integer
          when split_part(
            split_part(
              TRIM(
                both
                from
                  bb.order_time_display
              ),
              ' '::text,
              1
            ),
            '/'::text,
            3
          )::integer > 2400 then split_part(
            split_part(
              TRIM(
                both
                from
                  bb.order_time_display
              ),
              ' '::text,
              1
            ),
            '/'::text,
            3
          )::integer - 543
          else split_part(
            split_part(
              TRIM(
                both
                from
                  bb.order_time_display
              ),
              ' '::text,
              1
            ),
            '/'::text,
            3
          )::integer
        end,
        split_part(
          split_part(
            TRIM(
              both
              from
                bb.order_time_display
            ),
            ' '::text,
            1
          ),
          '/'::text,
          2
        )::integer,
        split_part(
          split_part(
            TRIM(
              both
              from
                bb.order_time_display
            ),
            ' '::text,
            1
          ),
          '/'::text,
          1
        )::integer,
        split_part(
          split_part(
            TRIM(
              both
              from
                bb.order_time_display
            ),
            ' '::text,
            2
          ),
          ':'::text,
          1
        )::integer,
        split_part(
          split_part(
            TRIM(
              both
              from
                bb.order_time_display
            ),
            ' '::text,
            2
          ),
          ':'::text,
          2
        )::integer,
        split_part(
          split_part(
            TRIM(
              both
              from
                bb.order_time_display
            ),
            ' '::text,
            2
          ),
          ':'::text,
          3
        )::double precision,
        'Asia/Bangkok'::text
      ) as order_at
  ) clock
  join parcels p on replace(
    replace(COALESCE(bb.phone, ''::text), '-'::text, ''::text),
    ' '::text,
    ''::text
  ) = replace(
    replace(
      COALESCE(p.phone_number, ''::text),
      '-'::text,
      ''::text
    ),
    ' '::text,
    ''::text
  )
  and (
    NULLIF(btrim(p.pickup_date), ''::text)::timestamp without time zone AT TIME ZONE 'Asia/Bangkok'::text
  ) >= bb.order_time
order by
  bb.upsert_key,
  (
    NULLIF(btrim(p.pickup_date), ''::text)::timestamp without time zone
  ) desc nulls last;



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
  and upper(btrim(COALESCE(pulse.facebook_tracking_status, ''::text))) <> all (array[
    '⚡SENT'::text, '🔥SENT'::text, 'SENT'::text, 'SUCCESS'::text,
    'COMPLETED'::text, 'DELIVERED'::text, 'SENT_TO_TELEGRAM'::text
  ])
  and upper(btrim(COALESCE(pulse.parcel_status_emoji, ''::text))) <> all (array[
    '⚡SENT'::text, '🔥SENT'::text, 'SENT'::text, 'SUCCESS'::text,
    'COMPLETED'::text, 'DELIVERED'::text, 'SENT_TO_TELEGRAM'::text
  ])
  and NULLIF(btrim(COALESCE(pulse.facebook_tracking_sent_at, ''::text)), '') is null
  and NULLIF(btrim(COALESCE(pulse.sent_at, ''::text)), '') is null
  and strpos(
    COALESCE(pulse.facebook_tracking_message, ''::text),
    '📌📣 ส่งแล้ว'::text
  ) = 0
order by
  pulse.upsert_key,
  pulse.order_time desc nulls last,
  pulse.pickup_date desc nulls last;



drop view if exists public."📓DEAD_xXx_NOTE";
create view public."📓DEAD_xXx_NOTE" as
select
  parcel.tracking_number,
  COALESCE(ord.upsert_key, parcel.upsert_key) as upsert_key,
  COALESCE(ord.chat_link_key, parcel.chat_link_key) as chat_link_key,
  COALESCE(ord.express_send_route, parcel.send_facebook_route) as express_send_route,
  COALESCE(parcel.parcel_status_emoji, ord.parcel_status_emoji) as parcel_status_emoji,
  COALESCE(ord.facebook_name, parcel.recipient_name, parcel.consignee) as facebook_name,
  ord."threadId",
  ord.time_th,
  ord.customer_id,
  ord.order_date,
  ord.order_time,
  ord.order_time_display,
  ord.order_time_source,
  COALESCE(ord.page_id, parcel.page_id) as page_id,
  COALESCE(ord.page_name, parcel.page_name) as page_name,
  COALESCE(ord.order_number, parcel.order_number) as order_number,
  COALESCE(ord.phone, parcel.phone_number) as phone,
  ord.extracted_phone,
  ord.original,
  COALESCE(ord.message_id, parcel.message_id) as message_id,
  ord.customer_latest_message,
  ord.customer_message_time_th,
  ord.customer_message_text,
  ord.page_latest_message,
  ord.page_message_time_th,
  ord.page_message_text,
  COALESCE(parcel.facebook_tracking_message, ord.facebook_tracking_message) as facebook_tracking_message,
  COALESCE(parcel.drakside_tracking_message, ord.drakside_tracking_message) as drakside_tracking_message,
  COALESCE(parcel.cod_amount, ord.cod_amount) as cod_amount,
  COALESCE(parcel.facebook_tracking_status, ord.facebook_tracking_status) as facebook_tracking_status,
  COALESCE(parcel.facebook_tracking_sent_at, ord.facebook_tracking_sent_at) as facebook_tracking_sent_at,
  ord.access_token,
  ord.created_at,
  parcel.sent_at
from parcels parcel
left join lateral (
  select ord.*
  from "xXx_🧿RDERCONTROL_xXx" ord
  where (
    NULLIF(btrim(parcel.upsert_key), '') is not null
    and btrim(ord.upsert_key) = btrim(parcel.upsert_key)
  ) or (
    NULLIF(btrim(parcel.order_number), '') is not null
    and btrim(ord.order_number) = btrim(parcel.order_number)
  ) or (
    NULLIF(btrim(parcel.phone_number), '') is not null
    and regexp_replace(COALESCE(ord.phone, ''), '[^0-9]', '', 'g') = regexp_replace(parcel.phone_number, '[^0-9]', '', 'g')
  )
  order by ord.updated_at desc nulls last, ord.created_at desc nulls last
  limit 1
) ord on true
where
  NULLIF(btrim(parcel.tracking_number), '') is not null
  and strpos(
    COALESCE(parcel.facebook_tracking_message, ord.facebook_tracking_message, ''::text),
    '📌📣 ส่งแล้ว'::text
  ) > 0
  and (
    NULLIF(btrim(parcel.sent_at), '') is not null
    or NULLIF(btrim(parcel.facebook_tracking_sent_at), '') is not null
    or upper(btrim(COALESCE(parcel.parcel_status_emoji, ''))) = any (array['⚡SENT','🔥SENT','SENT','SUCCESS','COMPLETED','DELIVERED','SENT_TO_TELEGRAM'])
    or upper(btrim(COALESCE(parcel.facebook_tracking_status, ''))) = any (array['⚡SENT','🔥SENT','SENT','SUCCESS','COMPLETED','DELIVERED','SENT_TO_TELEGRAM'])
    or upper(btrim(COALESCE(parcel.delivery_status, ''))) = any (array['⚡SENT','🔥SENT','SENT','SUCCESS','COMPLETED','DELIVERED','SENT_TO_TELEGRAM'])
    or upper(btrim(COALESCE(ord.facebook_tracking_status, ''))) = any (array['⚡SENT','🔥SENT','SENT','SUCCESS','COMPLETED','DELIVERED','SENT_TO_TELEGRAM'])
  );
