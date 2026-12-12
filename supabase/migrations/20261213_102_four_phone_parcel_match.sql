-- ============================================================================
-- ROOM 03 / PARCEL PROJECT · FOUR PHONE-ONLY PARCEL MATCH
--
-- รันไฟล์นี้ใน Supabase Project ที่มี public.parcels เท่านั้น
-- ไม่ใช่ Chat Project เพราะ chat_order_inbox_current อยู่คนละ Project
--
-- Four ส่ง phone มาอย่างเดียวสำหรับการชนลูกค้า/ออเดอร์
-- ห้ามใช้ order_number เป็นเงื่อนไขค้นหา และห้าม fallback ไปใช้ chat_link_key
--
-- ผลลัพธ์:
--   matched   = พบเลขเดียวจาก phone นี้
--   ambiguous = พบหลายแถวจาก phone เดียวกัน ห้ามเดา
--   not_found = ไม่พบเลขจาก phone นี้
-- ============================================================================

begin;

create or replace function public.normalize_four_phone(value text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(coalesce(value, ''), '\D', '', 'g'), '');
$$;

create index if not exists idx_parcels_phone_digits
  on public.parcels ((public.normalize_four_phone(phone_number)))
  where nullif(btrim(coalesce(phone_number, '')), '') is not null;

create or replace function public.match_four_parcel_by_phone(p_phone text)
returns table (
  match_status text,
  match_count integer,
  matched_phone text,
  tracking_number text,
  pickup_date text,
  recipient_name text,
  address text,
  cod_amount numeric,
  delivery_status text,
  sent_at timestamptz,
  source_lane text,
  order_number text
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_phone text := public.normalize_four_phone(p_phone);
  v_count integer;
begin
  if v_phone is null or v_phone !~ '^0[0-9]{9}$' then
    raise exception 'match_four_parcel_by_phone: phone must be a 10-digit Thai phone';
  end if;

  select count(*)::integer into v_count
  from public.parcels p
  where public.normalize_four_phone(p.phone_number) = v_phone
    and nullif(btrim(coalesce(p.tracking_number, '')), '') is not null;

  if v_count = 0 then
    return query select
      'not_found'::text, 0, v_phone, null::text, null::text, null::text,
      null::text, null::numeric, null::text, null::timestamptz, null::text, null::text;
    return;
  end if;

  if v_count > 1 then
    return query select
      'ambiguous'::text, v_count, v_phone, null::text, null::text, null::text,
      null::text, null::numeric, null::text, null::timestamptz, null::text, null::text;
    return;
  end if;

  return query
  select
    'matched'::text,
    1,
    public.normalize_four_phone(p.phone_number),
    nullif(btrim(p.tracking_number), ''),
    p.pickup_date::text,
    p.recipient_name,
    p.address,
    p.cod_amount,
    p.delivery_status,
    p.sent_at,
    p.source_lane,
    p.order_number
  from public.parcels p
  where public.normalize_four_phone(p.phone_number) = v_phone
    and nullif(btrim(coalesce(p.tracking_number, '')), '') is not null
  order by p.pickup_date desc nulls last
  limit 1;
end;
$$;

grant execute on function public.match_four_parcel_by_phone(text) to authenticated;

grant execute on function public.match_four_parcel_by_phone(text) to service_role;

commit;

-- ตัวอย่างเรียกจาก SQL Editor:
-- select * from public.match_four_parcel_by_phone('090-920-6829');
-- ต้องได้ matched_phone = 0909206829 และ tracking_number ของเบอร์นี้
-- ถ้าได้ ambiguous ห้ามเลือกแถวเอง ให้เข้า queue ตรวจสอบ
