-- BB VAULT ONLY. Do not run this migration against ST.
-- Allow BB's old key and the shared key; the BB app now reads/writes SNIPER_ORDERS.
begin;

alter table public.chat_product_highlights
  drop constraint if exists chat_product_highlights_app_key_check;

alter table public.chat_product_highlights
  add constraint chat_product_highlights_app_key_check
  check (app_key in ('BB_STORE_ORDERS', 'SNIPER_ORDERS'));

-- Preserve existing BB pins under the new key if it is not already configured.
-- Keep the legacy row for rollback/compatibility and never overwrite SNIPER_ORDERS.
insert into public.chat_product_highlights (app_key, product_names, updated_at)
select 'SNIPER_ORDERS', product_names, updated_at
from public.chat_product_highlights
where app_key = 'BB_STORE_ORDERS'
on conflict (app_key) do nothing;

notify pgrst, 'reload schema';
commit;
