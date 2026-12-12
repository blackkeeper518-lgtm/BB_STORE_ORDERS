-- ROOM2 · durable order/tracking source for the web
-- inbox_alerts remains an event feed; this table is the durable current order list.

begin;

create table if not exists public.chat_order_inbox (
  id bigint generated always as identity primary key,
  dedupe_key text not null,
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
  updated_at timestamptz not null default now(),
  constraint uq_chat_order_inbox_dedupe_key unique (dedupe_key)
);

create index if not exists idx_chat_order_inbox_recent
  on public.chat_order_inbox (occurred_at desc, id desc);
create index if not exists idx_chat_order_inbox_open
  on public.chat_order_inbox (is_open, is_archived, occurred_at desc);
create index if not exists idx_chat_order_inbox_room
  on public.chat_order_inbox (page_id, thread_id, occurred_at desc);
create index if not exists idx_chat_order_inbox_link
  on public.chat_order_inbox (chat_link_key)
  where nullif(btrim(chat_link_key), '') is not null;
create index if not exists idx_chat_order_inbox_order_number
  on public.chat_order_inbox (order_number);

commit;
