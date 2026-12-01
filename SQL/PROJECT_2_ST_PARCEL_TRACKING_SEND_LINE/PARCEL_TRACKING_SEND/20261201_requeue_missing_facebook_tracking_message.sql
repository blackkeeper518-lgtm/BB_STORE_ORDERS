-- SAFE RECOVERY: preview first, then update only Facebook tracking state.
-- Rule: a parcel with no facebook_tracking_message is not proven sent to Facebook.
-- It clears only parcel.sent_at plus the three Facebook/ordercontrol markers;
-- delivery_status remains untouched.

-- 1) PREVIEW: inspect rows before changing anything.
select
  ord.upsert_key,
  parcel.id as parcel_row_id,
  parcel.tracking_number,
  ord.page_id,
  ord."threadId" as thread_id,
  coalesce(ord.facebook_name, ord.customer_name) as customer_name,
  ord.facebook_tracking_status,
  ord.facebook_tracking_sent_at,
  ord.parcel_status_emoji,
  parcel.sent_at,
  ord.facebook_tracking_message,
  ord.drakside_tracking_message
from public.parcels parcel
join public."🧿BB_xXx_ORDERCONTROL" ord
  on regexp_replace(coalesce(ord.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.phone_number, ''), '[^0-9]', '', 'g')
  or regexp_replace(coalesce(ord.extracted_phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.phone_number, ''), '[^0-9]', '', 'g')
  or regexp_replace(coalesce(ord.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.order_phone, ''), '[^0-9]', '', 'g')
  or regexp_replace(coalesce(ord.extracted_phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.order_phone, ''), '[^0-9]', '', 'g')
where nullif(btrim(coalesce(parcel.tracking_number, '')), '') is not null
  and nullif(btrim(coalesce(ord.facebook_tracking_message, '')), '') is null
  and upper(btrim(coalesce(ord.facebook_tracking_status, ''))) in ('SENT', '🔥SENT', '⚡SENT', 'SUCCESS', 'COMPLETED', 'DELIVERED', 'SENT_TO_TELEGRAM')
order by parcel.pickup_date desc nulls last;

-- 2) UPDATE: run only after checking the preview above.
-- Clears the confirmed three fields only; delivery_status remains untouched.
-- The update is intentionally limited to rows with a real parcel tracking number.
update public.parcels parcel
set sent_at = null
where nullif(btrim(coalesce(parcel.tracking_number, '')), '') is not null
  and exists (
    select 1
    from public."🧿BB_xXx_ORDERCONTROL" ord
    where (
      regexp_replace(coalesce(ord.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.phone_number, ''), '[^0-9]', '', 'g')
      or regexp_replace(coalesce(ord.extracted_phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.phone_number, ''), '[^0-9]', '', 'g')
      or regexp_replace(coalesce(ord.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.order_phone, ''), '[^0-9]', '', 'g')
      or regexp_replace(coalesce(ord.extracted_phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.order_phone, ''), '[^0-9]', '', 'g')
    )
      and nullif(btrim(coalesce(ord.facebook_tracking_message, '')), '') is null
      and upper(btrim(coalesce(ord.facebook_tracking_status, ''))) in ('SENT', '🔥SENT', '⚡SENT', 'SUCCESS', 'COMPLETED', 'DELIVERED', 'SENT_TO_TELEGRAM')
  );

update public."🧿BB_xXx_ORDERCONTROL" ord
set
  facebook_tracking_status = null,
  facebook_tracking_sent_at = null,
  parcel_status_emoji = case
    when upper(btrim(coalesce(ord.parcel_status_emoji, ''))) in ('SENT', '🔥SENT', '⚡SENT', 'SUCCESS', 'COMPLETED', 'DELIVERED', 'SENT_TO_TELEGRAM') then null
    else ord.parcel_status_emoji
  end
where exists (
  select 1
  from public.parcels parcel
  where nullif(btrim(coalesce(parcel.tracking_number, '')), '') is not null
    and (
      regexp_replace(coalesce(ord.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.phone_number, ''), '[^0-9]', '', 'g')
      or regexp_replace(coalesce(ord.extracted_phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.phone_number, ''), '[^0-9]', '', 'g')
      or regexp_replace(coalesce(ord.phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.order_phone, ''), '[^0-9]', '', 'g')
      or regexp_replace(coalesce(ord.extracted_phone, ''), '[^0-9]', '', 'g') = regexp_replace(coalesce(parcel.order_phone, ''), '[^0-9]', '', 'g')
    )
)
  and nullif(btrim(coalesce(ord.facebook_tracking_message, '')), '') is null
  and upper(btrim(coalesce(ord.facebook_tracking_status, ''))) in ('SENT', '🔥SENT', '⚡SENT', 'SUCCESS', 'COMPLETED', 'DELIVERED', 'SENT_TO_TELEGRAM');

-- 3) POST-CHECK: these rows should now leave DEAD and appear in ROGUE.
select count(*) as still_marked_facebook_sent
from public."🧿BB_xXx_ORDERCONTROL" ord
where nullif(btrim(coalesce(ord.facebook_tracking_message, '')), '') is null
  and upper(btrim(coalesce(ord.facebook_tracking_status, ''))) in ('SENT', '🔥SENT', '⚡SENT', 'SUCCESS', 'COMPLETED', 'DELIVERED', 'SENT_TO_TELEGRAM');
