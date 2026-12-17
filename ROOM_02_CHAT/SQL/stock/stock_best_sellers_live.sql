-- BB STORE · Bestseller ranking view (READ ONLY)
-- Run manually in the Supabase SQL Editor if/when you want to enable the new page.
-- This script creates/replaces only a VIEW; it does not modify stock or order rows.
-- Source: current stock_auto_deduction_state rows marked DEDUCTED.
-- Restored and REVIEW rows are excluded. Duplicate upsert_key rows across source tables
-- are reduced to the most recently updated successful deduction.
-- The legacy emoji output slot remains NULL for CREATE OR REPLACE compatibility; the
-- display_for_packer value is the complete product label and is the only label source.
-- The view returns every ranked product; clients may select Top 15 for display.
-- Today follows the system's Asia/Bangkok business day (14:00–13:59).
-- Week is the rolling seven business-day window; month is month-to-date.

create or replace view public.stock_best_sellers_live as
with clock as (
  select now() at time zone 'Asia/Bangkok' as now_local
),
source_rows as (
  select
    s.source_table,
    nullif(btrim(s.upsert_key), '') as upsert_key,
    nullif(btrim(s.sku), '') as sku,
    greatest(coalesce(s.quantity, 0), 0) as quantity,
    s.order_time_display,
    s.updated_at,
    regexp_match(
      btrim(coalesce(s.order_time_display, '')),
      '^([0-9]{1,2})/([0-9]{1,2})/([0-9]{2}|[0-9]{4})[[:space:]]+([0-9]{1,2}):([0-9]{2})(:[0-9]{2})?'
    ) as time_parts
  from public.stock_auto_deduction_state s
  where upper(btrim(coalesce(s.status, ''))) = 'DEDUCTED'
    and s.source_table in ('🗝️HERMES_ARCHIVE', '🌀SINGULARITY_xXx_EXCHANGE')
    and nullif(btrim(s.upsert_key), '') is not null
    and nullif(btrim(s.sku), '') is not null
    and coalesce(s.quantity, 0) > 0
),
parsed_rows as (
  select
    r.*,
    case
      when r.time_parts[3]::integer < 100 then r.time_parts[3]::integer + 1957
      when r.time_parts[3]::integer >= 2400 then r.time_parts[3]::integer - 543
      else r.time_parts[3]::integer
    end as sale_year,
    r.time_parts[2]::integer as sale_month,
    r.time_parts[1]::integer as sale_day,
    r.time_parts[4]::integer as sale_hour,
    r.time_parts[5]::integer as sale_minute,
    coalesce(nullif(ltrim(r.time_parts[6], ':'), '')::integer, 0) as sale_second
  from source_rows r
  where r.time_parts is not null
),
checked_rows as (
  select
    p.*,
    case
      when p.sale_year between 1900 and 2200 and p.sale_month between 1 and 12
        then extract(day from (make_date(p.sale_year, p.sale_month, 1) + interval '1 month - 1 day'))::integer
      else 0
    end as days_in_month
  from parsed_rows p
),
valid_rows as (
  select
    p.source_table,
    p.upsert_key,
    p.sku,
    p.quantity,
    p.updated_at,
    case
      when p.sale_day between 1 and p.days_in_month
        and p.sale_hour between 0 and 23
        and p.sale_minute between 0 and 59
        and p.sale_second between 0 and 59
        then make_timestamp(p.sale_year, p.sale_month, p.sale_day, p.sale_hour, p.sale_minute, p.sale_second::double precision)
      else null
    end as sold_at_local
  from checked_rows p
),
current_deductions as (
  select distinct on (v.upsert_key)
    v.upsert_key,
    v.sku,
    v.quantity,
    v.sold_at_local
  from valid_rows v
  where v.sold_at_local is not null
  order by v.upsert_key, v.updated_at desc nulls last, v.source_table
),
periods as (
  select 'today'::text as period, b.today_start as period_start, b.now_local as period_end
  from (
    select
      c.now_local,
      case
        when c.now_local::time >= time '14:00'
          then date_trunc('day', c.now_local) + interval '14 hours'
        else date_trunc('day', c.now_local) - interval '10 hours'
      end as today_start
    from clock c
  ) b
  union all
  select 'week'::text, b.today_start - interval '6 days', b.now_local
  from (
    select
      c.now_local,
      case
        when c.now_local::time >= time '14:00'
          then date_trunc('day', c.now_local) + interval '14 hours'
        else date_trunc('day', c.now_local) - interval '10 hours'
      end as today_start
    from clock c
  ) b
  union all
  select 'month'::text, date_trunc('month', c.now_local), c.now_local
  from clock c
),
product_sales as (
  select
    p.period,
    d.sku,
    coalesce(
      nullif(btrim(pm.display_for_packer), ''),
      nullif(btrim(pm.master_display_for_packer), ''),
      nullif(btrim(pm.th_name), ''),
      d.sku
    ) as display_for_packer,
    nullif(btrim(pm.th_name), '') as th_name,
    sum(d.quantity)::bigint as total_quantity,
    count(*)::integer as order_count
  from periods p
  join current_deductions d
    on d.sold_at_local >= p.period_start
   and d.sold_at_local <= p.period_end
  left join lateral (
    select
      m.master_display_for_packer,
      m.display_for_packer,
      m.th_name
    from public."🛒product_master" m
    where upper(btrim(coalesce(m.master_sku, ''))) = upper(btrim(d.sku))
    order by m.id
    limit 1
  ) pm on true
  group by 1, 2, 3, 4
),
ranked as (
  select
    s.period,
    row_number() over (
      partition by s.period
      order by s.total_quantity desc, s.order_count desc, s.sku asc
    )::integer as rank,
    s.sku,
    s.display_for_packer,
    s.th_name,
    null::text as emoji,
    s.total_quantity,
    s.order_count
  from product_sales s
)
select period, rank, sku, display_for_packer, th_name, emoji, total_quantity, order_count
from ranked;
