-- ================================================================
-- ROOM2 · CHAT ORDER INBOX · FULL ONE-SHOT SQL
--
-- หน้าที่:
--   1) inbox_alerts3/4 เป็น event feed ของกระดิ่ง ไม่ใช่ source ของแท็บออเดอร์
--   2) chat_order_inbox_current เป็น source ถาวรของแท็บออเดอร์และปุ่มจ่อเลข
--   3) หนึ่งห้องมีหนึ่งแถวออเดอร์ปัจจุบัน
--   4) จับคู่ด้วย chat_link_key ก่อน และ fallback ด้วย page_id + thread_id
--   5) Four/n8n เรียก public.upsert_chat_order_inbox_current(jsonb) เพื่อ insert/update
--
-- รันไฟล์นี้ครั้งเดียวใน Supabase SQL Editor
-- ================================================================

begin;

-- Upgrade from the earlier draft name, if it already exists.
do $$
begin
  if to_regclass('public.chat_order_inbox') is not null
     and not exists (
       select 1 from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public'
         and c.relname = 'chat_order_inbox_current'
         and c.relkind = 'r'
     ) then
    if exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public'
        and c.relname = 'chat_order_inbox_current'
        and c.relkind = 'v'
    ) then
      execute 'drop view public.chat_order_inbox_current';
    end if;
    execute 'alter table public.chat_order_inbox rename to chat_order_inbox_current';
  end if;
end $$;

do $$
begin
  if exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'chat_order_inbox_current'
      and c.relkind = 'v'
  ) then
    execute 'drop view public.chat_order_inbox_current';
  end if;
end $$;

create table if not exists public.chat_order_inbox_current (
  order_inbox_id bigint generated always as identity primary key,
  dedupe_key text null,
  order_number text not null,
  page_id text not null,
  thread_id text not null,
  chat_link_key text null,
  page_name text null,
  facebook_name text null,
  phone text null,
  preview text null,
  order_number_display text null,
  order_time text null,
  order_time_display text null,
  cod_amount numeric(12, 2) null,
  shipping_carrier text null,
  tracking_number text null,
  drakside_tracking_message text null,
  facebook_tracking_message text null,
  parcel_status_emoji text null,
  order_status text not null default 'new',
  is_open boolean not null default true,
  is_archived boolean not null default false,
  occurred_at timestamptz not null default now(),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- รองรับกรณีเคยสร้างตารางจาก migration รุ่นก่อนที่ใช้ id
 do $$
 begin
   if exists (
     select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'chat_order_inbox_current'
       and column_name = 'id'
   ) and not exists (
     select 1 from information_schema.columns
     where table_schema = 'public'
       and table_name = 'chat_order_inbox_current'
       and column_name = 'order_inbox_id'
   ) then
     alter table public.chat_order_inbox_current rename column id to order_inbox_id;
   end if;
 end $$;

-- เติมคอลัมน์ที่อาจขาดจากตารางเดิมแบบ idempotent
alter table public.chat_order_inbox_current
  add column if not exists dedupe_key text,
  add column if not exists order_number text,
  add column if not exists page_id text,
  add column if not exists thread_id text,
  add column if not exists chat_link_key text,
  add column if not exists page_name text,
  add column if not exists facebook_name text,
  add column if not exists phone text,
  add column if not exists preview text,
  add column if not exists order_number_display text,
  add column if not exists order_time text,
  add column if not exists order_time_display text,
  add column if not exists cod_amount numeric(12, 2),
  add column if not exists shipping_carrier text,
  add column if not exists tracking_number text,
  add column if not exists drakside_tracking_message text,
  add column if not exists facebook_tracking_message text,
  add column if not exists parcel_status_emoji text,
  add column if not exists facebook_tracking_status text,
  add column if not exists facebook_tracking_sent_at timestamptz,
  add column if not exists sent_at timestamptz,
  add column if not exists message_id text,
  add column if not exists recipient_id text,
  add column if not exists recipient_name text,
  add column if not exists portal_key text,
  add column if not exists send_facebook_route text,
  add column if not exists source_lane text,
  add column if not exists order_status text default 'new',
  add column if not exists is_open boolean default true,
  add column if not exists is_archived boolean default false,
  add column if not exists occurred_at timestamptz default now(),
  add column if not exists first_seen_at timestamptz default now(),
  add column if not exists last_seen_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

-- ตารางนี้เป็น current-room table ไม่ใช่ event history จึงไม่ใช้ dedupe_key เป็น unique
alter table public.chat_order_inbox_current
  drop constraint if exists uq_chat_order_inbox_current_dedupe_key;

-- ทำให้ค่า default ของแถวเก่าครบถ้วน
update public.chat_order_inbox_current
set
  order_status = coalesce(nullif(order_status, ''), 'new'),
  is_open = coalesce(is_open, true),
  is_archived = coalesce(is_archived, false),
  occurred_at = coalesce(occurred_at, now()),
  first_seen_at = coalesce(first_seen_at, occurred_at, now()),
  last_seen_at = coalesce(last_seen_at, occurred_at, now()),
  updated_at = coalesce(updated_at, now())
where order_status is null
   or order_status = ''
   or is_open is null
   or is_archived is null
   or occurred_at is null
   or first_seen_at is null
   or last_seen_at is null
   or updated_at is null;

-- ไม่ว่า caller จะส่ง chat_link_key มาแบบไหน ฐานข้อมูลจะใช้ค่ามาตรฐานเดียวกัน
create or replace function public.set_chat_order_inbox_current_canonical_key()
returns trigger
language plpgsql
as $$
begin
  if nullif(btrim(new.page_id), '') is null
     or nullif(btrim(new.thread_id), '') is null then
    raise exception 'chat_order_inbox_current: page_id and thread_id are required';
  end if;
  new.chat_link_key := btrim(new.page_id) || '_' || btrim(new.thread_id);
  return new;
end;
$$;

drop trigger if exists trg_chat_order_inbox_current_canonical_key
  on public.chat_order_inbox_current;

create trigger trg_chat_order_inbox_current_canonical_key
before insert or update of page_id, thread_id, chat_link_key
on public.chat_order_inbox_current
for each row execute function public.set_chat_order_inbox_current_canonical_key();

-- chat_link_key เป็นคีย์ถาวรของห้อง: page_id || '_' || thread_id
-- เติม/แก้ข้อมูลเก่าให้เป็น canonical ก่อนบังคับ constraint
update public.chat_order_inbox_current
set chat_link_key = page_id || '_' || thread_id
where nullif(btrim(page_id), '') is not null
  and nullif(btrim(thread_id), '') is not null
  and chat_link_key is distinct from page_id || '_' || thread_id;

alter table public.chat_order_inbox_current
  alter column chat_link_key set not null;

alter table public.chat_order_inbox_current
  drop constraint if exists chat_order_inbox_current_chat_link_key_matches_room;

-- ตารางนี้เก็บ current order ต่อห้อง จึงเก็บแถวล่าสุดไว้หนึ่งแถวก่อนสร้าง unique index
with ranked as (
  select
    order_inbox_id,
    row_number() over (
      partition by chat_link_key
      order by updated_at desc nulls last, occurred_at desc nulls last, order_inbox_id desc
    ) as rn
  from public.chat_order_inbox_current
)
delete from public.chat_order_inbox_current c
using ranked r
where c.order_inbox_id = r.order_inbox_id
  and r.rn > 1;

alter table public.chat_order_inbox_current
  add constraint chat_order_inbox_current_chat_link_key_matches_room
  check (chat_link_key = page_id || '_' || thread_id);

create unique index if not exists uq_chat_order_inbox_current_chat_link_key
  on public.chat_order_inbox_current (chat_link_key);

create index if not exists idx_chat_order_inbox_current_recent
  on public.chat_order_inbox_current (occurred_at desc, order_inbox_id desc);

create index if not exists idx_chat_order_inbox_current_open
  on public.chat_order_inbox_current (is_open, is_archived, occurred_at desc);

create index if not exists idx_chat_order_inbox_current_order_number
  on public.chat_order_inbox_current (order_number);

create index if not exists idx_chat_order_inbox_current_tracking
  on public.chat_order_inbox_current (tracking_number)
  where nullif(btrim(tracking_number), '') is not null;

-- อัปเดต updated_at เมื่อมีการแก้แถวผ่าน SQL/API
create or replace function public.touch_chat_order_inbox_current_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.last_seen_at := now();
  return new;
end;
$$;

drop trigger if exists trg_chat_order_inbox_current_updated_at
  on public.chat_order_inbox_current;

create trigger trg_chat_order_inbox_current_updated_at
before update on public.chat_order_inbox_current
for each row execute function public.touch_chat_order_inbox_current_updated_at();

-- ================================================================
-- RPC UPSERT
-- เรียกจาก Four/n8n ด้วย JSON object หนึ่งก้อน
-- chat_link_key ถูกสร้างในฐานข้อมูลจาก page_id + thread_id เสมอ
-- ค่าที่เป็น null/ว่างจาก event ใหม่จะไม่ทับค่าดีของแถวเดิม
-- ================================================================

create or replace function public.upsert_chat_order_inbox_current(p_payload jsonb)
returns public.chat_order_inbox_current
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_row public.chat_order_inbox_current;
  v_dedupe_key text := nullif(btrim(p_payload->>'dedupe_key'), '');
  v_order_number text := nullif(btrim(coalesce(p_payload->>'order_number', p_payload->>'order_number_display')), '');
  v_page_id text := nullif(btrim(p_payload->>'page_id'), '');
  v_thread_id text := nullif(btrim(coalesce(p_payload->>'thread_id', p_payload->>'threadId')), '');
  v_chat_link_key text;
  v_occurred_at timestamptz := coalesce(nullif(p_payload->>'occurred_at', '')::timestamptz, now());
begin
  if v_order_number is null then
    raise exception 'chat_order_inbox_current: order_number is required';
  end if;
  if v_page_id is null or v_thread_id is null then
    raise exception 'chat_order_inbox_current: page_id and thread_id are required';
  end if;

  -- ไม่รับค่า chat_link_key จาก client เป็นตัวตัดสิน ใช้สูตรกลางของฐานข้อมูลเสมอ
  v_chat_link_key := v_page_id || '_' || v_thread_id;

  -- ล็อกแถวเดิมด้วย canonical chat_link_key เพียงคีย์เดียว
  select * into v_row
  from public.chat_order_inbox_current
  where chat_link_key = v_chat_link_key
  limit 1
  for update;

  if v_row.order_inbox_id is null then
    insert into public.chat_order_inbox_current (
      dedupe_key, order_number, page_id, thread_id, chat_link_key,
      page_name, facebook_name, phone, preview,
      order_number_display, order_time, order_time_display, cod_amount,
      shipping_carrier, tracking_number, drakside_tracking_message,
      facebook_tracking_message, parcel_status_emoji, facebook_tracking_status,
      facebook_tracking_sent_at, sent_at, message_id, recipient_id,
      recipient_name, portal_key, send_facebook_route, source_lane,
      order_status, is_open, is_archived, occurred_at,
      first_seen_at, last_seen_at, updated_at
    ) values (
      v_dedupe_key, v_order_number, v_page_id, v_thread_id, v_chat_link_key,
      nullif(p_payload->>'page_name', ''), nullif(p_payload->>'facebook_name', ''),
      nullif(p_payload->>'phone', ''), nullif(p_payload->>'preview', ''),
      nullif(p_payload->>'order_number_display', ''), nullif(p_payload->>'order_time', ''),
      nullif(p_payload->>'order_time_display', ''), nullif(p_payload->>'cod_amount', '')::numeric,
      nullif(p_payload->>'shipping_carrier', ''), nullif(p_payload->>'tracking_number', ''),
      nullif(p_payload->>'drakside_tracking_message', ''),
      nullif(p_payload->>'facebook_tracking_message', ''),
      nullif(p_payload->>'parcel_status_emoji', ''),
      nullif(p_payload->>'facebook_tracking_status', ''),
      nullif(p_payload->>'facebook_tracking_sent_at', '')::timestamptz,
      nullif(p_payload->>'sent_at', '')::timestamptz,
      nullif(p_payload->>'message_id', ''), nullif(p_payload->>'recipient_id', ''),
      nullif(p_payload->>'recipient_name', ''), nullif(p_payload->>'portal_key', ''),
      nullif(p_payload->>'send_facebook_route', ''), nullif(p_payload->>'source_lane', ''),
      coalesce(nullif(p_payload->>'order_status', ''), 'new'),
      coalesce((p_payload->>'is_open')::boolean, true),
      coalesce((p_payload->>'is_archived')::boolean, false),
      v_occurred_at, now(), now(), now()
    ) returning * into v_row;
  else
    update public.chat_order_inbox_current
    set
      dedupe_key = coalesce(v_dedupe_key, dedupe_key),
      order_number = v_order_number,
      page_id = v_page_id,
      thread_id = v_thread_id,
      chat_link_key = coalesce(v_chat_link_key, chat_link_key),
      page_name = coalesce(nullif(p_payload->>'page_name', ''), page_name),
      facebook_name = coalesce(nullif(p_payload->>'facebook_name', ''), facebook_name),
      phone = coalesce(nullif(p_payload->>'phone', ''), phone),
      preview = coalesce(nullif(p_payload->>'preview', ''), preview),
      order_number_display = coalesce(nullif(p_payload->>'order_number_display', ''), order_number_display),
      order_time = coalesce(nullif(p_payload->>'order_time', ''), order_time),
      order_time_display = coalesce(nullif(p_payload->>'order_time_display', ''), order_time_display),
      cod_amount = coalesce(nullif(p_payload->>'cod_amount', '')::numeric, cod_amount),
      shipping_carrier = coalesce(nullif(p_payload->>'shipping_carrier', ''), shipping_carrier),
      tracking_number = coalesce(nullif(p_payload->>'tracking_number', ''), tracking_number),
      drakside_tracking_message = coalesce(nullif(p_payload->>'drakside_tracking_message', ''), drakside_tracking_message),
      facebook_tracking_message = coalesce(nullif(p_payload->>'facebook_tracking_message', ''), facebook_tracking_message),
      parcel_status_emoji = coalesce(nullif(p_payload->>'parcel_status_emoji', ''), parcel_status_emoji),
      facebook_tracking_status = coalesce(nullif(p_payload->>'facebook_tracking_status', ''), facebook_tracking_status),
      facebook_tracking_sent_at = coalesce(nullif(p_payload->>'facebook_tracking_sent_at', '')::timestamptz, facebook_tracking_sent_at),
      sent_at = coalesce(nullif(p_payload->>'sent_at', '')::timestamptz, sent_at),
      message_id = coalesce(nullif(p_payload->>'message_id', ''), message_id),
      recipient_id = coalesce(nullif(p_payload->>'recipient_id', ''), recipient_id),
      recipient_name = coalesce(nullif(p_payload->>'recipient_name', ''), recipient_name),
      portal_key = coalesce(nullif(p_payload->>'portal_key', ''), portal_key),
      send_facebook_route = coalesce(nullif(p_payload->>'send_facebook_route', ''), send_facebook_route),
      source_lane = coalesce(nullif(p_payload->>'source_lane', ''), source_lane),
      occurred_at = greatest(occurred_at, v_occurred_at),
      is_open = coalesce((p_payload->>'is_open')::boolean, is_open),
      is_archived = coalesce((p_payload->>'is_archived')::boolean, is_archived)
    where order_inbox_id = v_row.order_inbox_id
    returning * into v_row;
  end if;

  return v_row;
end;
$$;


commit;

-- ================================================================
-- ตัวอย่างเรียก RPC จาก SQL Editor / n8n
-- ================================================================
-- select * from public.upsert_chat_order_inbox_current(jsonb_build_object(
--   'dedupe_key', 'order|103411062505149|t_27225300460392371|ORD_20261212-232102',
--   'order_number', 'ORD_20261212-232102',
--   'page_id', '103411062505149',
--   'thread_id', 't_27225300460392371',
--   'chat_link_key', '103411062505149_t_27225300460392371',
--   'page_name', '🎀BBεїзเบอร์หนึ่งสโตร์',
--   'facebook_name', 'Thamnu Phetngam',
--   'phone', '0611854944',
--   'preview', '🚨 [สถานะ: ปิดยอดสำเร็จ] 🚨',
--   'order_number_display', 'ORD_20261212-232102',
--   'order_time_display', '12/12/2026 16:20 น.',
--   'cod_amount', '260',
--   'shipping_carrier', '⚡ FLASH EXPRESS',
--   'occurred_at', '2026-12-12T16:21:02.000Z'
-- ));
--
-- เติมเลขภายหลังด้วยคีย์ห้องเดิม:
-- select * from public.upsert_chat_order_inbox_current(jsonb_build_object(
--   'order_number', 'ORD_20261212-232102',
--   'page_id', '103411062505149',
--   'thread_id', 't_27225300460392371',
--   'chat_link_key', '103411062505149_t_27225300460392371',
--   'tracking_number', 'TH45089F92VQ7A',
--   'drakside_tracking_message', '📦 เลขพัสดุ TH45089F92VQ7A',
--   'parcel_status_emoji', '🟡'
-- ));
