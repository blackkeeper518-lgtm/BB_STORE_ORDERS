-- ============================================================================
-- ROOM 02 · TRACKING PHONE MATCH GUARD
--
-- รันใน Chat Supabase Project เท่านั้น
--
-- กติกา:
--   - phone เป็นคีย์แมฟ tracking -> customer/order
--   - chat_link_key เป็นคีย์ห้องสำหรับ join กับ CHAT_HUB เท่านั้น
--   - ถ้า payload มี tracking ต้องมี phone
--   - ถ้าแถวเดิมมี phone อยู่แล้ว phone ของ tracking payload ต้องตรงกัน
--
-- Migration นี้ไม่เปลี่ยน unique key ของ current table และไม่ทำให้ phone
-- กลายเป็น primary key เพราะลูกค้าหนึ่งคนอาจมีหลายห้อง/หลายเพจได้
-- ============================================================================

begin;

create or replace function public.normalize_room2_phone(value text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(coalesce(value, ''), '\D', '', 'g'), '');
$$;

create or replace function public.guard_chat_order_tracking_phone_match()
returns trigger
language plpgsql
as $$
declare
  v_new_phone text := public.normalize_room2_phone(new.phone);
  v_old_phone text := case when tg_op = 'UPDATE' then public.normalize_room2_phone(old.phone) else null end;
  v_has_tracking boolean :=
    nullif(btrim(coalesce(new.tracking_number, '')), '') is not null
    or nullif(btrim(coalesce(new.drakside_tracking_message, '')), '') is not null
    or nullif(btrim(coalesce(new.facebook_tracking_message, '')), '') is not null
    or nullif(btrim(coalesce(new.facebook_tracking_status, '')), '') is not null
    or new.facebook_tracking_sent_at is not null
    or new.sent_at is not null;
begin
  if not v_has_tracking then
    return new;
  end if;

  if v_new_phone is null then
    raise exception
      'chat_order_inbox_current: phone is required to map tracking to an order';
  end if;

  if tg_op = 'UPDATE'
     and v_old_phone is not null
     and v_old_phone <> v_new_phone then
    raise exception
      'chat_order_inbox_current: tracking phone does not match current order phone';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_chat_order_tracking_phone_match
  on public.chat_order_inbox_current;

create trigger trg_chat_order_tracking_phone_match
before insert or update on public.chat_order_inbox_current
for each row execute function public.guard_chat_order_tracking_phone_match();

commit;

-- ตรวจแถวที่มี tracking แต่ไม่มี phone ก่อนเปิดใช้งานจริง:
-- select order_inbox_id, chat_link_key, tracking_number,
--        facebook_tracking_status, phone
-- from public.chat_order_inbox_current
-- where nullif(btrim(coalesce(tracking_number, '')), '') is not null
--    or nullif(btrim(coalesce(drakside_tracking_message, '')), '') is not null
--    or nullif(btrim(coalesce(facebook_tracking_message, '')), '') is not null
--    or nullif(btrim(coalesce(facebook_tracking_status, '')), '') is not null;
