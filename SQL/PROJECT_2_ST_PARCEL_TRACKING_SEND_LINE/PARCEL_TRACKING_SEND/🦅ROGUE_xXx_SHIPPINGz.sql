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
  bb.parcel_status_emoji,
  COALESCE(
    NULLIF(btrim(bb.facebook_tracking_status), ''::text),
    NULLIF(btrim(p.facebook_tracking_status), ''::text)
  ) as facebook_tracking_status,
  COALESCE(
    NULLIF(
      btrim(bb.facebook_tracking_sent_at::text),
      ''::text
    ),
    NULLIF(btrim(p.facebook_tracking_sent_at), ''::text)
  ) as facebook_tracking_sent_at,
  bb.facebook_tracking_message,
  bb.drakside_tracking_message,
  p.tracking_number,
  p.pickup_date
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