-- ROOM 01 · PACKING STATUS
-- Separate operator actions from N8N-owned order/source tables.
-- Safe to run once; does not alter, delete, or replace any order data.
begin;

create table if not exists public.order_packing_status (
  upsert_key text primary key,
  order_number text null,
  status text not null default 'READY_TO_PACK' check (status in ('READY_TO_PACK', 'PACKED')),
  packed_at timestamptz null,
  packed_by text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists order_packing_status_status_idx
  on public.order_packing_status (status, updated_at desc);

create index if not exists order_packing_status_packed_at_idx
  on public.order_packing_status (packed_at desc);

commit;
