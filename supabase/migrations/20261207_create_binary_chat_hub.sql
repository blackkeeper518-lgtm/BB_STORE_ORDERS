-- =========================================================
-- 🌠BINARY_xXx_CHAT_HUB
-- Lightweight latest-room projection for Supabase Free Tier
-- Run this whole file in the SQL Editor of SB12 to create or refresh the view.
-- Source tables remain unchanged. Chat messages still load by page_id + thread_id.
-- =========================================================

begin;

create or replace view public."🌠BINARY_xXx_CHAT_HUB"
with (security_invoker = true)
as
with source_rows as (
  -- Customer lane. delivery_status is intentionally omitted because it does
  -- not exist in Cust_Chat on SB12.
  select
    'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
    'customer'::text as speaker,
    c.page_id,
    c.thread_id,
    c.chat_link_key,
    c.page_name,
    c.portal_key,
    c.customer_id,
    c.customer_name,
    c.facebook_name,
    c.recipient_id,
    c.recipient_name,
    c.profile_picture_url,
    c.message_id,
    c.dedupe_key,
    c.message_row_id::text as message_row_id,
    coalesce(c.occurred_at, c.created_at) as occurred_at,
    c.time,
    c.time_th,
    c.message_time_display,
    coalesce(nullif(c.customer_message_text, ''), nullif(c.message_text, '')) as preview,
    c.customer_message_text,
    null::text as page_message_text,
    c.message_text,
    c.has_attachment,
    c.attachment_type,
    c.attachment_url,
    c.attachment_urls,
    c.attachments_raw,
    c.sticker_url,
    c.is_sent,
    c.sync_status,
    c.order_number,
    c.order_number_display,
    c.order_time,
    c.order_time_display,
    c.cod_amount,
    c.phone,
    c.manus_for_packer,
    c.tracking_number,
    c.parcel_status_emoji,
    null::text as delivery_status,
    c.shipping_carrier,
    c.facebook_tracking_message,
    c.drakside_tracking_message,
    c.created_at
  from public."Cust_Chat⭐BINARY_xXx_STAR" c
  where coalesce(c.occurred_at, c.created_at) >= now() - interval '2 days'
    and nullif(trim(c.page_id::text), '') is not null
    and nullif(trim(c.thread_id::text), '') is not null

  union all

  -- Page / admin lane.
  select
    'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
    'page'::text as speaker,
    p.page_id,
    p.thread_id,
    p.chat_link_key,
    p.page_name,
    p.portal_key,
    p.customer_id,
    p.customer_name,
    p.facebook_name,
    p.recipient_id,
    p.recipient_name,
    p.profile_picture_url,
    p.message_id,
    p.dedupe_key,
    p.message_row_id::text as message_row_id,
    coalesce(p.occurred_at, p.created_at) as occurred_at,
    p.time,
    p.time_th,
    p.message_time_display,
    coalesce(nullif(p.page_message_text, ''), nullif(p.message_text, ''), nullif(p.customer_message_text, '')) as preview,
    p.customer_message_text,
    coalesce(nullif(p.page_message_text, ''), nullif(p.message_text, '')) as page_message_text,
    coalesce(nullif(p.page_message_text, ''), nullif(p.message_text, '')) as message_text,
    p.has_attachment,
    p.attachment_type,
    p.attachment_url,
    p.attachment_urls,
    p.attachments_raw,
    p.sticker_url,
    p.is_sent,
    p.sync_status,
    p.order_number,
    p.order_number_display,
    p.order_time,
    p.order_time_display,
    p.cod_amount,
    p.phone,
    p.manus_for_packer,
    p.tracking_number,
    p.parcel_status_emoji,
    null::text as delivery_status,
    p.shipping_carrier,
    p.facebook_tracking_message,
    p.drakside_tracking_message,
    p.created_at
  from public."Pg_Chat⭐BINARY_xXx_STAR" p
  where coalesce(p.occurred_at, p.created_at) >= now() - interval '2 days'
    and nullif(trim(p.page_id::text), '') is not null
    and nullif(trim(p.thread_id::text), '') is not null

  union all

  -- LINE lane. line_channels is joined only for OA display/status metadata;
  -- line_messages remains the message source and keeps its own history.
  select
    'line_messages'::text as source_table,
    case
      when lower(coalesce(l.direction, l.speaker, l.source, '')) like '%out%'
        or lower(coalesce(l.direction, l.speaker, l.source, '')) like '%page%'
        or lower(coalesce(l.direction, l.speaker, l.source, '')) like '%admin%'
        then 'page'::text
      else 'customer'::text
    end as speaker,
    coalesce(nullif(l.destination, ''), nullif(l.oa_id, '')) as page_id,
    coalesce(nullif(l.conversation_id, ''), 'line_' || nullif(l.line_user_id, '')) as thread_id,
    coalesce(nullif(l.conversation_id, ''), 'line_' || nullif(l.line_user_id, '')) as chat_link_key,
    coalesce(ch.channel_name, nullif(l.destination, ''), nullif(l.oa_id, ''), 'LINE') as page_name,
    'LINE'::text as portal_key,
    nullif(l.line_user_id, '') as customer_id,
    coalesce(nullif(l.display_name, ''), nullif(l.line_user_id, '')) as customer_name,
    coalesce(nullif(l.display_name, ''), nullif(l.line_user_id, '')) as facebook_name,
    nullif(l.line_user_id, '') as recipient_id,
    coalesce(nullif(l.display_name, ''), nullif(l.line_user_id, '')) as recipient_name,
    l.profile_picture_url,
    coalesce(nullif(l.line_message_id, ''), nullif(l.message_id, ''), nullif(l.event_id, '')) as message_id,
    nullif(l.event_id, '') as dedupe_key,
    l.id::text as message_row_id,
    l.created_at as occurred_at,
    null::text as time,
    null::text as time_th,
    null::text as message_time_display,
    coalesce(nullif(l.message_text, ''), nullif(l.text, '')) as preview,
    case when lower(coalesce(l.direction, l.speaker, l.source, '')) like '%in%'
      then coalesce(nullif(l.message_text, ''), nullif(l.text, '')) else null end as customer_message_text,
    case when lower(coalesce(l.direction, l.speaker, l.source, '')) like '%out%'
      or lower(coalesce(l.direction, l.speaker, l.source, '')) like '%page%'
      or lower(coalesce(l.direction, l.speaker, l.source, '')) like '%admin%'
      then coalesce(nullif(l.message_text, ''), nullif(l.text, '')) else null end as page_message_text,
    case when lower(coalesce(l.direction, l.speaker, l.source, '')) like '%out%'
      or lower(coalesce(l.direction, l.speaker, l.source, '')) like '%page%'
      or lower(coalesce(l.direction, l.speaker, l.source, '')) like '%admin%'
      then coalesce(nullif(l.message_text, ''), nullif(l.text, '')) else null end as message_text,
    false as has_attachment,
    null::text as attachment_type,
    null::text as attachment_url,
    null as attachment_urls,
    null as attachments_raw,
    null::text as sticker_url,
    lower(coalesce(l.direction, l.speaker, l.source, '')) like '%out%' as is_sent,
    null::text as sync_status,
    null::text as order_number,
    null::text as order_number_display,
    null::text as order_time,
    null::text as order_time_display,
    null as cod_amount,
    null::text as phone,
    null::text as manus_for_packer,
    null::text as tracking_number,
    null::text as parcel_status_emoji,
    null::text as delivery_status,
    null::text as shipping_carrier,
    null::text as facebook_tracking_message,
    null::text as drakside_tracking_message,
    l.created_at
  from public.line_messages l
  left join public.line_channels ch
    on ch.oa_id = coalesce(nullif(l.destination, ''), nullif(l.oa_id, ''))
  where l.created_at >= now() - interval '2 days'
    and nullif(coalesce(l.destination, l.oa_id), '') is not null
    and nullif(l.line_user_id, '') is not null
),
ranked_source_rows as (
  select
    source_rows.*,
    first_value(
      case
        when source_table in ('Cust_Chat⭐BINARY_xXx_STAR', 'Pg_Chat⭐BINARY_xXx_STAR')
          then nullif(btrim(facebook_name), '')
        else null
      end
    ) over (
      partition by page_id, thread_id
      order by
        case
          when source_table in ('Cust_Chat⭐BINARY_xXx_STAR', 'Pg_Chat⭐BINARY_xXx_STAR')
            and nullif(btrim(facebook_name), '') is not null then 0
          else 1
        end,
        occurred_at desc nulls last,
        message_row_id desc nulls last,
        created_at desc nulls last
    ) as latest_facebook_name
  from source_rows
),
latest_room_row as (
  select distinct on (page_id, thread_id)
    source_table,
    speaker,
    page_id,
    thread_id,
    chat_link_key,
    page_name,
    portal_key,
    customer_id,
    customer_name,
    case when source_table = 'line_messages' then facebook_name else latest_facebook_name end as facebook_name,
    recipient_id,
    recipient_name,
    profile_picture_url,
    message_id,
    dedupe_key,
    message_row_id,
    occurred_at,
    time,
    time_th,
    message_time_display,
    preview,
    customer_message_text,
    page_message_text,
    message_text,
    has_attachment,
    attachment_type,
    attachment_url,
    attachment_urls,
    attachments_raw,
    sticker_url,
    is_sent,
    sync_status,
    order_number,
    order_number_display,
    order_time,
    order_time_display,
    cod_amount,
    phone,
    manus_for_packer,
    tracking_number,
    parcel_status_emoji,
    delivery_status,
    shipping_carrier,
    facebook_tracking_message,
    drakside_tracking_message,
    created_at
  from ranked_source_rows
  order by page_id, thread_id, occurred_at desc nulls last, message_row_id desc nulls last, created_at desc nulls last
)
select * from latest_room_row;

-- These indexes support the two filters and the latest-row ordering.
create index if not exists "idx_cust_chat_hub_recent"
  on public."Cust_Chat⭐BINARY_xXx_STAR" (occurred_at desc, page_id, thread_id);

create index if not exists "idx_pg_chat_hub_recent"
  on public."Pg_Chat⭐BINARY_xXx_STAR" (occurred_at desc, page_id, thread_id);

drop index if exists public.line_messages_hub_recent;
create index if not exists line_messages_hub_recent
  on public.line_messages (created_at desc, destination, conversation_id, line_user_id);

commit;

-- Smoke test after the migration:
-- select page_id, thread_id, page_name, customer_name, speaker, preview, occurred_at
-- from public."🌠BINARY_xXx_CHAT_HUB"
-- order by occurred_at desc nulls last
-- limit 20;
