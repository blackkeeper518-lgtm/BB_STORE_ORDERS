-- Optional ROOM 2 view for manually inspecting the active Bangkok business day (14:00–14:00).
-- Before 14:00 local time, the window starts at 14:00 on the previous day.
-- At/after 14:00, it starts at 14:00 today. The upper bound is exclusive.
-- Requires public.chat_order_inbox_current with the columns selected below.

create index if not exists idx_chat_order_inbox_current_recent
  on public.chat_order_inbox_current using btree (occurred_at desc, order_inbox_id desc);

create or replace view public.chat_order_inbox_current_14_today
with (security_invoker = true)
as
with bangkok_clock as (
  select timezone('Asia/Bangkok', now()) as local_now
),
business_window as (
  select
    case
      when local_now::time < time '14:00:00'
        then date_trunc('day', local_now) + interval '14 hours' - interval '1 day'
      else date_trunc('day', local_now) + interval '14 hours'
    end as start_local
  from bangkok_clock
)
select
  inbox.order_inbox_id,
  inbox.dedupe_key,
  inbox.order_number,
  inbox.page_id,
  inbox.thread_id,
  inbox.chat_link_key,
  inbox.page_name,
  inbox.facebook_name,
  inbox.phone,
  inbox.preview,
  inbox.order_number_display,
  inbox.order_time,
  inbox.order_time_display,
  inbox.cod_amount,
  inbox.shipping_carrier,
  inbox.tracking_number,
  inbox.drakside_tracking_message,
  inbox.facebook_tracking_message,
  inbox.parcel_status_emoji,
  inbox.order_status,
  inbox.is_open,
  inbox.is_archived,
  inbox.occurred_at,
  inbox.first_seen_at,
  inbox.last_seen_at,
  inbox.updated_at
from public.chat_order_inbox_current as inbox
cross join business_window
where inbox.occurred_at >= timezone('Asia/Bangkok', business_window.start_local)
  and inbox.occurred_at < timezone('Asia/Bangkok', business_window.start_local + interval '1 day');

comment on view public.chat_order_inbox_current_14_today is
  'ROOM 2 manual inspection view: rows in the active Bangkok business day from 14:00 inclusive to next-day 14:00 exclusive.';

revoke all privileges on table public.chat_order_inbox_current_14_today from public;
revoke all privileges on table public.chat_order_inbox_current_14_today from anon, authenticated;
grant select on table public.chat_order_inbox_current_14_today to service_role;

notify pgrst, 'reload schema';
