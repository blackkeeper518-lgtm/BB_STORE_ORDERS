-- ROOM 01 · ORDER PIPELINE
-- Current business window for 🌑ECLIPSE_xXx_PROTOCOL
-- System business day: 14:00 -> 14:00, Asia/Bangkok.
-- This is a normal view: source rows remain untouched and no data is copied.
-- The application can switch to this view after it is created and verified in Supabase.

create or replace view public."🌑ECLIPSE_CURRENT_BUSINESS" as
with source_rows as (
  select
    e.*,
    regexp_match(
      trim(coalesce(e.order_time_display, e.message_time_display, '')),
      '^(\d{1,2})/(\d{1,2})/(\d{2}|\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?'
    ) as time_parts
  from public."🌑ECLIPSE_xXx_PROTOCOL" e
), parsed_rows as (
  select
    s.*,
    case
      when s.time_parts is null then null::timestamptz
      else make_timestamptz(
        case
          when length(s.time_parts[3]) = 2 then 1957 + s.time_parts[3]::int
          when s.time_parts[3]::int >= 2400 then s.time_parts[3]::int - 543
          else s.time_parts[3]::int
        end,
        s.time_parts[2]::int,
        s.time_parts[1]::int,
        s.time_parts[4]::int,
        s.time_parts[5]::int,
        coalesce(nullif(s.time_parts[6], '')::int, 0),
        'Asia/Bangkok'
      )
    end as order_time_display_bangkok
  from source_rows s
), business_bounds as (
  select
    (
      (
        (now() at time zone 'Asia/Bangkok')::date + time '14:00'
      )
      - case
          when (now() at time zone 'Asia/Bangkok')::time < time '14:00'
            then interval '1 day'
          else interval '0 day'
        end
    ) at time zone 'Asia/Bangkok' as business_start,
    (
      (
        (now() at time zone 'Asia/Bangkok')::date + time '14:00'
      )
      - case
          when (now() at time zone 'Asia/Bangkok')::time < time '14:00'
            then interval '1 day'
          else interval '0 day'
        end
      + interval '24 hours'
    ) at time zone 'Asia/Bangkok' as business_end
), in_window as (
  select p.*
  from parsed_rows p
  cross join business_bounds b
  where p.order_time_display_bangkok >= b.business_start
    and p.order_time_display_bangkok < b.business_end
), ranked as (
  select
    w.*,
    row_number() over (
      partition by
        coalesce(nullif(trim(w.page_id::text), ''), 'NO_PAGE'),
        coalesce(
          nullif(trim(w.order_number::text), ''),
          nullif(trim(w.upsert_key::text), ''),
          nullif(trim(w.dedupe_key::text), ''),
          nullif(trim(w.chat_link_key::text), ''),
          md5(row_to_json(w)::text)
        )
      order by
        w.order_time_display_bangkok desc nulls last,
        w.order_time desc nulls last,
        w.occurred_at desc nulls last,
        w.id desc nulls last
    ) as business_order_rank
  from in_window w
)
select
  r.*
from ranked r
where r.business_order_rank = 1;

comment on view public."🌑ECLIPSE_CURRENT_BUSINESS" is
  'ROOM 01 current business orders from 🌑ECLIPSE_xXx_PROTOCOL, 14:00-14:00 Asia/Bangkok, deduplicated by page and order identity.';

grant select on public."🌑ECLIPSE_CURRENT_BUSINESS" to service_role;
