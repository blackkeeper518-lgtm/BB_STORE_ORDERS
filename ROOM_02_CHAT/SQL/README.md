# ROOM 2 Chat SQL

This folder contains Room 2 chat SQL sources. Treat the older SQL as preserved source material, not as one additive script to run from top to bottom.

## Current inbox business-day view

The focused SQL migration is [`supabase/migrations/20261215_room2_chat_order_inbox_14_today.sql`](../../supabase/migrations/20261215_room2_chat_order_inbox_14_today.sql). It creates `public.chat_order_inbox_current_14_today` from `public.chat_order_inbox_current`, adds the recent-row index, and grants read access to `service_role` only. Its Bangkok business-day window is `[14:00, next day 14:00)`: before 14:00 it uses yesterday at 14:00 as the start; at or after 14:00 it uses today at 14:00. The end boundary is exclusive.

This view is for manual inspection only. No web-app/server read path or application test was changed to use it. Apply the migration only after the base table and selected columns exist. This task did not run SQL against Supabase.

## Preserved sources and cautions

- [`🌌BB_CHAT.sql`](./🌌BB_CHAT.sql) is an ordered Room 2 source snapshot. It still contains non-idempotent `CREATE TABLE`/trigger statements, repeated constraints/indexes/triggers, and references to chat inbox trigger functions that are not defined in the repository. It also retains a Room 3 parcel lookup RPC. Do not run the full file as an install or rerun bundle until those dependencies and duplicates have been resolved from authoritative source SQL.
- [`SQL/PROJECT_3_ST_CHAT/CHAT/FULLCHAT12-12-69_BUNDLE.sql`](../../SQL/PROJECT_3_ST_CHAT/CHAT/FULLCHAT12-12-69_BUNDLE.sql) remains important legacy source material. It is not safe to blindly replay: it drops/recreates the hub view, clears `dedupe_key` values, and drops indexes with `CASCADE`.
- [`supabase/migrations/20261210_room2_chat_hub_exact_view.sql`](../../supabase/migrations/20261210_room2_chat_hub_exact_view.sql) and the wide `🌠BINARY_xXx_CHAT_HUB` definition in `🌌BB_CHAT.sql` are competing view contracts. The backend expects the wider column set declared in `server/supabase.ts`; reconcile the deployed `CHAT_HUB` contract before applying either competing definition.
- `🌠BINARY_xXx_CHAT_HUB_AFTER_14_TODAY` in `🌌BB_CHAT.sql` follows the same dynamic 14:00 Bangkok window. It is part of the source snapshot and is not included in the focused inbox migration above.

The focused migration does not attempt to invent missing trigger helper functions or to replace legacy SQL. Those must be reconciled against the actual automation/write path before the full Room 2 schema can be called complete.
