-- ROOM2 · remove legacy chat-send signal columns
--
-- Four Signal is now the source of truth for delivery/window state.
-- Run the updated CHAT_HUB view definition first. This script intentionally
-- does not use CASCADE, so PostgreSQL will stop instead of silently removing
-- a dependent view or function.

begin;

alter table public."Cust_Chat⭐BINARY_xXx_STAR"
  drop column if exists send_facebook_route,
  drop column if exists is_24h_window_valid,
  drop column if exists is_within_24h,
  drop column if exists can_send_standard,
  drop column if exists customer_chat_age_hours,
  drop column if exists chat_age_hours,
  drop column if exists messaging_tag_required;

alter table public."Pg_Chat⭐BINARY_xXx_STAR"
  drop column if exists send_facebook_route,
  drop column if exists is_24h_window_valid,
  drop column if exists is_within_24h,
  drop column if exists can_send_standard,
  drop column if exists customer_chat_age_hours,
  drop column if exists chat_age_hours,
  drop column if exists messaging_tag_required;

commit;
