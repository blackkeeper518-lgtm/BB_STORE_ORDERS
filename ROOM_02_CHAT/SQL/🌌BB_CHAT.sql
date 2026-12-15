-- ============================================================================
-- ROOM_02_CHAT · CHAT SYSTEM SQL
-- จัดกลุ่ม statement ตามลำดับ: ตาราง → indexes → triggers → views
-- ปรับเฉพาะขอบเขต view AFTER_14_TODAY ให้เป็นวันทำการ 14:00; ยังไม่ได้รันไฟล์นี้
-- หมายเหตุ: trigger functions ที่ถูกเรียกไม่ได้ประกาศในไฟล์ต้นทางนี้
-- ============================================================================

-- 01 · TABLES
-- ----------------------------------------------------------------------------

create table public."Cust_Chat⭐BINARY_xXx_STAR" (
  message_row_id bigint generated always as identity not null,
  page_id text not null,
  page_name text null,
  portal_key text null,
  thread_id text not null,
  customer_id text null,
  customer_name text null,
  recipient_id text null,
  facebook_name text null,
  profile_picture_url text null,
  phone text null,
  message_id text null,
  dedupe_key text null,
  chat_link_key text null,
  tracking_number text null,
  drakside_tracking_message text null,
  parcel_status_emoji text null,
  speaker text not null default 'customer'::text,
  is_sent boolean not null default false,
  occurred_at timestamp with time zone not null,
  message_time_display text null,
  has_attachment boolean not null default false,
  attachment_type text null,
  attachment_url text null,
  attachment_urls jsonb not null default '[]'::jsonb,
  attachments_raw jsonb not null default '[]'::jsonb,
  customer_message_text text null,
  source_lane text null,
  sync_status text null,
  "time" timestamp with time zone null,
  time_th text null,
  customer_message_time_th text null,
  sticker_url text null,
  shares_link text null,
  facebook_tracking_message text null,
  facebook_tracking_status text null,
  facebook_tracking_sent_at timestamp with time zone null,
  constraint "Cust_Chat⭐BINARY_xXx_STAR_pkey" primary key (message_row_id)
) TABLESPACE pg_default;

create table public."Pg_Chat⭐BINARY_xXx_STAR" (
  message_row_id bigint generated always as identity not null,
  page_id text not null,
  page_name text null,
  portal_key text null,
  thread_id text not null,
  customer_id text null,
  customer_name text null,
  recipient_id text null,
  facebook_name text null,
  profile_picture_url text null,
  phone text null,
  message_id text null,
  dedupe_key text null,
  chat_link_key text null,
  tracking_number text null,
  drakside_tracking_message text null,
  parcel_status_emoji text null,
  speaker text not null default 'page'::text,
  is_sent boolean not null default true,
  occurred_at timestamp with time zone not null,
  message_time_display text null,
  has_attachment boolean not null default false,
  attachment_type text null,
  attachment_url text null,
  attachment_urls jsonb not null default '[]'::jsonb,
  attachments_raw jsonb not null default '[]'::jsonb,
  page_message_text text null,
  source_lane text null,
  sync_status text null,
  "time" timestamp with time zone null,
  time_th text null,
  page_message_time_th text null,
  sticker_url text null,
  shares_link text null,
  facebook_tracking_message text null,
  facebook_tracking_status text null,
  facebook_tracking_sent_at timestamp with time zone null,
  constraint "Pg_Chat⭐BINARY_xXx_STAR_pkey" primary key (message_row_id)
) TABLESPACE pg_default;

create table public.chat_order_inbox_current (
  order_inbox_id bigint generated always as identity not null,
  dedupe_key text not null,
  order_number text not null,
  page_id text not null,
  thread_id text not null,
  chat_link_key text not null,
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
  order_status text not null default 'new'::text,
  is_open boolean not null default true,
  is_archived boolean not null default false,
  occurred_at timestamp with time zone not null default now(),
  first_seen_at timestamp with time zone not null default now(),
  last_seen_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  facebook_tracking_status text null,
  facebook_tracking_sent_at text null,
  message_time_display text null,
  constraint chat_order_inbox_pkey primary key (order_inbox_id),
  constraint chat_order_inbox_chat_link_key_matches_room check (
    (
      chat_link_key = ((page_id || '_'::text) || thread_id)
    )
  ),
  constraint chat_order_inbox_current_chat_link_key_matches_room check (
    (
      chat_link_key = ((page_id || '_'::text) || thread_id)
    )
  )
) TABLESPACE pg_default;

create table public.inbox_alerts (
  alert_id bigint generated always as identity not null,
  dedupe_key text not null,
  alert_type text not null,
  page_id text not null,
  thread_id text not null,
  facebook_name text null,
  preview text null,
  order_number text null,
  occurred_at timestamp with time zone not null default now(),
  alert_time_display text null,
  page_name text null,
  chat_link_key text null,
  constraint inbox_alerts_pkey primary key (alert_id),
  constraint uq_cust_chat_link_key unique (chat_link_key)
) TABLESPACE pg_default;

create table public.line_channels (
  id bigint generated by default as identity not null,
  channel_id text not null,
  channel_name text not null,
  oa_id text not null,
  channel_access_token text not null,
  channel_secret text null,
  is_active boolean not null default true,
  status text not null default 'ON'::text,
  status_web text not null default 'ON'::text,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint line_channels_pkey primary key (id),
  constraint line_channels_channel_id_key unique (channel_id),
  constraint line_channels_oa_id_key unique (oa_id)
) TABLESPACE pg_default;

create table public.line_messages (
  id bigint generated by default as identity not null,
  channel text not null default 'line'::text,
  conversation_id text not null,
  event_id text not null,
  line_user_id text not null,
  line_message_id text null,
  message_type text null,
  message_text text null,
  reply_token text null,
  direction text not null default 'incoming'::text,
  is_read boolean not null default false,
  created_at timestamp with time zone not null default now(),
  source text null,
  destination text null,
  event_type text null,
  source_type text null,
  group_id text null,
  room_id text null,
  event_timestamp bigint null,
  raw_event jsonb null,
  display_name text null,
  profile_picture_url text null,
  message_id text null,
  oa_id text null,
  user_id text null,
  text text null,
  speaker text null,
  raw_payload jsonb null,
  is_message_event boolean null,
  webhook_event_id text null,
  content text null,
  customer_name text null,
  media_url text null,
  image_url text null,
  attachment_url text null,
  content_url text null,
  file_url text null,
  sticker_id text null,
  constraint line_messages_pkey primary key (id),
  constraint line_messages_event_id_key unique (event_id)
) TABLESPACE pg_default;

create table public."🌈MILKY_WAY_xXx_TOKEN _PAGE" (
  page_id text not null,
  page_name text null,
  access_token text null,
  status text null,
  status_web text null,
  updated_at timestamp with time zone not null default now(),
  created_at timestamp with time zone not null default now(),
  constraint page_tokens_vault_pkey primary key (page_id)
) TABLESPACE pg_default;

create table public."🏴‍☠️SIRIUS_xXx_CRASH" (
  case_id text not null,
  branch text not null default ''::text,
  carrier_employee text not null default ''::text,
  area text not null default ''::text,
  updated_at timestamp with time zone not null default now(),
  constraint st_delivery_case_notes_pkey primary key (case_id)
) TABLESPACE pg_default;

-- 02 · INDEXES
-- ----------------------------------------------------------------------------

create index IF not exists idx_cust_chat_room_cursor on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (
  page_id,
  thread_id,
  occurred_at desc,
  message_row_id desc
) TABLESPACE pg_default;

create index IF not exists idx_cust_chat_recent on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (occurred_at desc, message_row_id desc) TABLESPACE pg_default;

create index IF not exists idx_cust_chat_message_id on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default
where
  (message_id is not null);

create index IF not exists idx_cust_chat_phone on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (phone) TABLESPACE pg_default
where
  (phone is not null);

create index IF not exists ix_cust_chat_room2_thread_time on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (page_id, thread_id, occurred_at desc) TABLESPACE pg_default;

create index IF not exists ix_cust_chat_room2_message_id on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default;

create index IF not exists ix_cust_chat_room2_dedupe_key on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (dedupe_key) TABLESPACE pg_default;

create unique INDEX IF not exists uq_cust_chat_message_id_key on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default;

create index IF not exists idx_cust_chat_tracking on public."Cust_Chat⭐BINARY_xXx_STAR" using btree (tracking_number) TABLESPACE pg_default
where
  (
    (tracking_number is not null)
    and (btrim(tracking_number) <> ''::text)
  );

create index IF not exists idx_pg_chat_room_cursor on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (
  page_id,
  thread_id,
  occurred_at desc,
  message_row_id desc
) TABLESPACE pg_default;

create index IF not exists idx_pg_chat_recent on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (occurred_at desc, message_row_id desc) TABLESPACE pg_default;

create index IF not exists idx_pg_chat_message_id on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default
where
  (message_id is not null);

create index IF not exists idx_pg_chat_tracking on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (tracking_number) TABLESPACE pg_default
where
  (tracking_number is not null);

create index IF not exists ix_pg_chat_room2_thread_time on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (page_id, thread_id, occurred_at desc) TABLESPACE pg_default;

create index IF not exists ix_pg_chat_room2_message_id on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default;

create index IF not exists ix_pg_chat_room2_dedupe_key on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (dedupe_key) TABLESPACE pg_default;

create unique INDEX IF not exists uq_pg_chat_message_id_key on public."Pg_Chat⭐BINARY_xXx_STAR" using btree (message_id) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_recent on public.chat_order_inbox_current using btree (occurred_at desc, order_inbox_id desc) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_open on public.chat_order_inbox_current using btree (is_open, is_archived, occurred_at desc) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_room on public.chat_order_inbox_current using btree (page_id, thread_id, occurred_at desc) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_link on public.chat_order_inbox_current using btree (chat_link_key) TABLESPACE pg_default
where
  (
    NULLIF(btrim(chat_link_key), ''::text) is not null
  );

create index IF not exists idx_chat_order_inbox_order_number on public.chat_order_inbox_current using btree (order_number) TABLESPACE pg_default;

create unique INDEX IF not exists uq_chat_order_inbox_chat_link_key on public.chat_order_inbox_current using btree (chat_link_key) TABLESPACE pg_default
where
  (
    NULLIF(btrim(chat_link_key), ''::text) is not null
  );

create index IF not exists idx_chat_order_inbox_tracking on public.chat_order_inbox_current using btree (tracking_number) TABLESPACE pg_default
where
  (
    NULLIF(btrim(tracking_number), ''::text) is not null
  );

create unique INDEX IF not exists uq_chat_order_inbox_current_chat_link_key on public.chat_order_inbox_current using btree (chat_link_key) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_current_recent on public.chat_order_inbox_current using btree (occurred_at desc, order_inbox_id desc) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_current_open on public.chat_order_inbox_current using btree (is_open, is_archived, occurred_at desc) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_current_order_number on public.chat_order_inbox_current using btree (order_number) TABLESPACE pg_default;

create index IF not exists idx_chat_order_inbox_current_tracking on public.chat_order_inbox_current using btree (tracking_number) TABLESPACE pg_default
where
  (
    NULLIF(btrim(tracking_number), ''::text) is not null
  );

create index IF not exists idx_inbox_alerts_recent on public.inbox_alerts using btree (occurred_at desc, alert_id desc) TABLESPACE pg_default;

create index IF not exists idx_inbox_alerts_order_cutoff on public.inbox_alerts using btree (occurred_at, page_id, thread_id) TABLESPACE pg_default
where
  (alert_type = 'new_order'::text);

create index IF not exists idx_inbox_alerts_room_recent on public.inbox_alerts using btree (
  page_id,
  thread_id,
  occurred_at desc,
  alert_id desc
) TABLESPACE pg_default;

create index IF not exists idx_inbox_alerts_new_order on public.inbox_alerts using btree (occurred_at desc, alert_id desc) TABLESPACE pg_default
where
  (alert_type = 'new_order'::text);

create unique INDEX IF not exists uq_inbox_alerts_chat_link_key on public.inbox_alerts using btree (chat_link_key) TABLESPACE pg_default;

create index IF not exists idx_inbox_alerts_new_order_cutoff on public.inbox_alerts using btree (occurred_at, page_id, thread_id) TABLESPACE pg_default
where
  (alert_type = 'new_order'::text);

create index IF not exists line_messages_user_idx on public.line_messages using btree (line_user_id) TABLESPACE pg_default;

create index IF not exists line_messages_conversation_idx on public.line_messages using btree (conversation_id) TABLESPACE pg_default;

create index IF not exists line_messages_destination_idx on public.line_messages using btree (destination) TABLESPACE pg_default;

create index IF not exists line_messages_line_user_idx on public.line_messages using btree (line_user_id) TABLESPACE pg_default;

create unique INDEX IF not exists line_messages_event_id_uidx on public.line_messages using btree (event_id) TABLESPACE pg_default;

create index IF not exists line_messages_hub_recent on public.line_messages using btree (
  created_at desc,
  destination,
  conversation_id,
  line_user_id
) TABLESPACE pg_default;

create index IF not exists idx_line_messages_user on public.line_messages using btree (line_user_id) TABLESPACE pg_default;

create index IF not exists idx_line_messages_conversation on public.line_messages using btree (conversation_id) TABLESPACE pg_default;

create index IF not exists idx_line_messages_destination on public.line_messages using btree (destination) TABLESPACE pg_default;

create index IF not exists idx_line_messages_recent on public.line_messages using btree (
  created_at desc,
  destination,
  conversation_id,
  line_user_id
) TABLESPACE pg_default;

-- 03 · TRIGGERS
-- ----------------------------------------------------------------------------

create trigger trg_chat_order_inbox_canonical_key BEFORE INSERT
or
update OF page_id,
thread_id,
chat_link_key on chat_order_inbox_current for EACH row
execute FUNCTION set_chat_order_inbox_canonical_key ();

create trigger trg_chat_order_inbox_current_canonical_key BEFORE INSERT
or
update OF page_id,
thread_id,
chat_link_key on chat_order_inbox_current for EACH row
execute FUNCTION set_chat_order_inbox_current_canonical_key ();

create trigger trg_chat_order_inbox_current_updated_at BEFORE
update on chat_order_inbox_current for EACH row
execute FUNCTION touch_chat_order_inbox_current_updated_at ();

create trigger trg_chat_order_inbox_updated_at BEFORE
update on chat_order_inbox_current for EACH row
execute FUNCTION touch_chat_order_inbox_updated_at ();

create trigger milky_way_token_page_touch_updated_at BEFORE
update on "🌈MILKY_WAY_xXx_TOKEN _PAGE" for EACH row
execute FUNCTION touch_milky_way_token_page_updated_at ();

-- 04 · VIEWS
-- ----------------------------------------------------------------------------

create view public."🌓VAGABOND_xXx_DISMISS"
with
  (security_invoker = true) as
with
  source_rows as (
    select
      'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
      c_1.message_row_id::text as physical_id,
      c_1.message_row_id::text as message_row_id,
      c_1.chat_link_key,
      c_1.page_id,
      c_1.page_name,
      c_1.thread_id,
      null::text as thread_id_legacy,
      c_1.customer_id,
      c_1.customer_name,
      c_1.recipient_id,
      null::text as recipient_name,
      COALESCE(
        NULLIF(
          lower(
            TRIM(
              both
              from
                c_1.speaker
            )
          ),
          ''::text
        ),
        'customer'::text
      ) as speaker_type,
      c_1.message_id,
      c_1.dedupe_key,
      c_1.occurred_at,
      c_1.occurred_at as message_time,
      null::timestamp with time zone as created_at,
      NULLIF(c_1.customer_message_text, ''::text) as customer_message_text,
      null::text as page_message_text,
      null::text as facebook_tracking_message,
      NULLIF(c_1.drakside_tracking_message, ''::text) as drakside_tracking_message,
      NULLIF(c_1.customer_message_text, ''::text) as legacy_message_text,
      c_1.tracking_number,
      null::text as order_number,
      null::text as order_number_display,
      null::text as upsert_key,
      c_1.phone,
      null::text as shipping_carrier,
      null::text as area,
      null::text as branch,
      null::text as carrier_employee,
      null::text as facebook_tracking_status,
      null::text as delivery_status,
      null::text as telegram_status,
      null::text as telegram_sent_at
    from
      "Cust_Chat⭐BINARY_xXx_STAR" c_1
    union all
    select
      'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
      p.message_row_id::text as physical_id,
      p.message_row_id::text as message_row_id,
      p.chat_link_key,
      p.page_id,
      p.page_name,
      p.thread_id,
      null::text as thread_id_legacy,
      p.customer_id,
      p.customer_name,
      p.recipient_id,
      null::text as recipient_name,
      COALESCE(
        NULLIF(
          lower(
            TRIM(
              both
              from
                p.speaker
            )
          ),
          ''::text
        ),
        'page'::text
      ) as speaker_type,
      p.message_id,
      p.dedupe_key,
      p.occurred_at,
      p.occurred_at as message_time,
      null::timestamp with time zone as created_at,
      null::text as customer_message_text,
      NULLIF(p.page_message_text, ''::text) as page_message_text,
      null::text as facebook_tracking_message,
      NULLIF(p.drakside_tracking_message, ''::text) as drakside_tracking_message,
      NULLIF(p.page_message_text, ''::text) as legacy_message_text,
      p.tracking_number,
      null::text as order_number,
      null::text as order_number_display,
      null::text as upsert_key,
      p.phone,
      null::text as shipping_carrier,
      null::text as area,
      null::text as branch,
      null::text as carrier_employee,
      null::text as facebook_tracking_status,
      null::text as delivery_status,
      null::text as telegram_status,
      null::text as telegram_sent_at
    from
      "Pg_Chat⭐BINARY_xXx_STAR" p
  ),
  normalized as (
    select
      s.source_table,
      s.physical_id,
      s.message_row_id,
      s.chat_link_key,
      s.page_id,
      s.page_name,
      s.thread_id,
      s.thread_id_legacy,
      s.customer_id,
      s.customer_name,
      s.recipient_id,
      s.recipient_name,
      s.speaker_type,
      s.message_id,
      s.dedupe_key,
      s.occurred_at,
      s.message_time,
      s.created_at,
      s.customer_message_text,
      s.page_message_text,
      s.facebook_tracking_message,
      s.drakside_tracking_message,
      s.legacy_message_text,
      s.tracking_number,
      s.order_number,
      s.order_number_display,
      s.upsert_key,
      s.phone,
      s.shipping_carrier,
      s.area,
      s.branch,
      s.carrier_employee,
      s.facebook_tracking_status,
      s.delivery_status,
      s.telegram_status,
      s.telegram_sent_at,
      COALESCE(
        NULLIF(s.customer_message_text, ''::text),
        NULLIF(s.page_message_text, ''::text),
        NULLIF(s.legacy_message_text, ''::text),
        ''::text
      ) as message_text,
      regexp_replace(
        COALESCE(
          NULLIF(s.customer_message_text, ''::text),
          NULLIF(s.page_message_text, ''::text),
          NULLIF(s.legacy_message_text, ''::text),
          ''::text
        ),
        '[[:space:]]+'::text,
        ''::text,
        'g'::text
      ) as normalized_message,
      COALESCE(s.occurred_at, s.message_time, s.created_at) as event_time,
      COALESCE(
        NULLIF(s.message_row_id, ''::text),
        NULLIF(s.message_id, ''::text),
        NULLIF(s.dedupe_key, ''::text),
        NULLIF(s.physical_id, ''::text),
        md5(
          concat_ws(
            '|'::text,
            s.page_id,
            s.thread_id,
            s.legacy_message_text
          )
        )
      ) as source_message_key
    from
      source_rows s
  ),
  cases as (
    select
      md5(
        concat_ws(
          '|'::text,
          n.source_table,
          n.source_message_key,
          n.page_id,
          n.thread_id,
          n.event_time::text,
          n.message_text
        )
      ) as case_id,
      n.source_table,
      n.physical_id,
      n.message_row_id,
      n.chat_link_key,
      n.page_id,
      n.page_name,
      n.thread_id,
      n.thread_id_legacy,
      n.customer_id,
      n.customer_name,
      n.recipient_id,
      n.recipient_name,
      n.speaker_type,
      n.message_id,
      n.dedupe_key,
      n.occurred_at,
      n.message_time,
      n.created_at,
      n.customer_message_text,
      n.page_message_text,
      n.facebook_tracking_message,
      n.drakside_tracking_message,
      n.legacy_message_text,
      n.tracking_number,
      n.order_number,
      n.order_number_display,
      n.upsert_key,
      n.phone,
      n.shipping_carrier,
      n.area,
      n.branch,
      n.carrier_employee,
      n.facebook_tracking_status,
      n.delivery_status,
      n.telegram_status,
      n.telegram_sent_at,
      n.message_text,
      n.normalized_message,
      n.event_time,
      n.source_message_key
    from
      normalized n
    where
      n.normalized_message ~~ '%สินค้าหมด%'::text
      or n.normalized_message ~~ '%ของหมด%'::text
      or n.normalized_message ~~ '%หมดสต๊อก%'::text
      or n.normalized_message ~~ '%ไม่มีสินค้า%'::text
      or n.normalized_message ~~ '%สินค้าไม่พอ%'::text
      or n.normalized_message ~~ '%หมดค่ะ%'::text
      or n.normalized_message ~~ '%หมดคะ%'::text
      or n.normalized_message ~~ '%หมดครับ%'::text
      or n.normalized_message ~~ '%หมดจ้า%'::text
      or n.normalized_message ~~ '%หมดแล้ว%'::text
      or n.normalized_message ~* 'out[_ -]?of[_ -]?stock'::text
      or n.normalized_message ~~ '%ปิดงาน%'::text
      or n.normalized_message ~~ '%ยกเลิก%'::text
      or n.normalized_message ~~ '%ไม่เอาแล้ว%'::text
      or n.normalized_message ~ 'สั่ง.{0,16}แล้วไม่รับ'::text
  )
select
  case_id as id,
  case_id,
  source_table,
  source_message_key,
  message_row_id,
  message_id,
  dedupe_key,
  chat_link_key,
  page_id,
  page_name,
  thread_id,
  thread_id as conversation_key,
  thread_id_legacy,
  customer_id,
  customer_name,
  recipient_id,
  recipient_name,
  speaker_type,
  event_time as occurred_at,
  created_at,
  customer_message_text,
  page_message_text,
  facebook_tracking_message,
  drakside_tracking_message,
  message_text,
  tracking_number,
  order_number,
  order_number_display,
  upsert_key,
  phone,
  shipping_carrier,
  area,
  branch,
  carrier_employee,
  facebook_tracking_status,
  delivery_status,
  telegram_status,
  telegram_sent_at,
  case
    when normalized_message ~~ '%สินค้าหมด%'::text
    or normalized_message ~~ '%ของหมด%'::text
    or normalized_message ~~ '%หมดสต๊อก%'::text
    or normalized_message ~~ '%ไม่มีสินค้า%'::text
    or normalized_message ~~ '%สินค้าไม่พอ%'::text
    or normalized_message ~~ '%หมดค่ะ%'::text
    or normalized_message ~~ '%หมดคะ%'::text
    or normalized_message ~~ '%หมดครับ%'::text
    or normalized_message ~~ '%หมดจ้า%'::text
    or normalized_message ~~ '%หมดแล้ว%'::text
    or normalized_message ~* 'out[_ -]?of[_ -]?stock'::text then 'out_of_stock'::text
    when normalized_message ~~ '%ปิดงาน%'::text then 'close_job'::text
    when normalized_message ~~ '%ยกเลิก%'::text
    or normalized_message ~~ '%ไม่เอาแล้ว%'::text then 'cancel'::text
    when normalized_message ~ 'สั่ง.{0,16}แล้วไม่รับ'::text then 'refusal'::text
    else 'other'::text
  end as case_type,
  case
    when normalized_message ~~ '%สินค้าหมด%'::text
    or normalized_message ~~ '%ของหมด%'::text
    or normalized_message ~~ '%หมดสต๊อก%'::text
    or normalized_message ~~ '%ไม่มีสินค้า%'::text
    or normalized_message ~~ '%สินค้าไม่พอ%'::text
    or normalized_message ~~ '%หมดค่ะ%'::text
    or normalized_message ~~ '%หมดคะ%'::text
    or normalized_message ~~ '%หมดครับ%'::text
    or normalized_message ~~ '%หมดจ้า%'::text
    or normalized_message ~~ '%หมดแล้ว%'::text
    or normalized_message ~* 'out[_ -]?of[_ -]?stock'::text then 'สินค้าหมด / สต๊อกไม่พอ'::text
    when normalized_message ~~ '%ปิดงาน%'::text then 'ปิดงาน'::text
    when normalized_message ~~ '%ยกเลิก%'::text
    or normalized_message ~~ '%ไม่เอาแล้ว%'::text then 'ยกเลิก / ไม่เอาแล้ว'::text
    when normalized_message ~ 'สั่ง.{0,16}แล้วไม่รับ'::text then 'สั่งแล้วไม่รับ'::text
    else 'ไม่ระบุประเภท'::text
  end as case_label
from
  cases c;

create view public."🌠BINARY_xXx_CHAT_HUB"
with
  (security_invoker = false) as
with
  latest_cust as (
    select distinct
      on (c.page_id, c.thread_id) 'Cust_Chat⭐BINARY_xXx_STAR'::text as source_table,
      c.message_row_id,
      c.page_id,
      c.page_name,
      c.portal_key,
      c.thread_id,
      c.customer_id,
      c.customer_name,
      c.recipient_id,
      c.facebook_name,
      c.profile_picture_url,
      c.phone,
      c.message_id,
      c.dedupe_key,
      c.chat_link_key,
      c.tracking_number,
      c.drakside_tracking_message,
      c.facebook_tracking_message,
      c.facebook_tracking_status,
      c.facebook_tracking_sent_at,
      c.parcel_status_emoji,
      c.speaker,
      c.is_sent,
      c."time",
      c.occurred_at,
      c.time_th,
      c.message_time_display,
      c.customer_message_time_th,
      null::text as page_message_time_th,
      c.has_attachment,
      c.attachment_type,
      c.customer_message_text as preview,
      c.source_lane,
      c.sync_status
    from
      "Cust_Chat⭐BINARY_xXx_STAR" c
    where
      c.occurred_at >= (now() - '2 days'::interval)
      and NULLIF(
        TRIM(
          both
          from
            c.page_id
        ),
        ''::text
      ) is not null
      and NULLIF(
        TRIM(
          both
          from
            c.thread_id
        ),
        ''::text
      ) is not null
    order by
      c.page_id,
      c.thread_id,
      c.occurred_at desc nulls last,
      c.message_row_id desc
  ),
  latest_pg as (
    select distinct
      on (p.page_id, p.thread_id) 'Pg_Chat⭐BINARY_xXx_STAR'::text as source_table,
      p.message_row_id,
      p.page_id,
      p.page_name,
      p.portal_key,
      p.thread_id,
      p.customer_id,
      p.customer_name,
      p.recipient_id,
      p.facebook_name,
      p.profile_picture_url,
      p.phone,
      p.message_id,
      p.dedupe_key,
      p.chat_link_key,
      p.tracking_number,
      p.drakside_tracking_message,
      p.facebook_tracking_message,
      p.facebook_tracking_status,
      p.facebook_tracking_sent_at,
      p.parcel_status_emoji,
      p.speaker,
      p.is_sent,
      p."time",
      p.occurred_at,
      p.time_th,
      p.message_time_display,
      null::text as customer_message_time_th,
      p.page_message_time_th,
      p.has_attachment,
      p.attachment_type,
      p.page_message_text as preview,
      p.source_lane,
      p.sync_status
    from
      "Pg_Chat⭐BINARY_xXx_STAR" p
    where
      p.occurred_at >= (now() - '2 days'::interval)
      and NULLIF(
        TRIM(
          both
          from
            p.page_id
        ),
        ''::text
      ) is not null
      and NULLIF(
        TRIM(
          both
          from
            p.thread_id
        ),
        ''::text
      ) is not null
    order by
      p.page_id,
      p.thread_id,
      p.occurred_at desc nulls last,
      p.message_row_id desc
  ),
  both_sides as (
    select
      latest_cust.source_table,
      latest_cust.message_row_id,
      latest_cust.page_id,
      latest_cust.page_name,
      latest_cust.portal_key,
      latest_cust.thread_id,
      latest_cust.customer_id,
      latest_cust.customer_name,
      latest_cust.recipient_id,
      latest_cust.facebook_name,
      latest_cust.profile_picture_url,
      latest_cust.phone,
      latest_cust.message_id,
      latest_cust.dedupe_key,
      latest_cust.chat_link_key,
      latest_cust.tracking_number,
      latest_cust.drakside_tracking_message,
      latest_cust.facebook_tracking_message,
      latest_cust.facebook_tracking_status,
      latest_cust.facebook_tracking_sent_at,
      latest_cust.parcel_status_emoji,
      latest_cust.speaker,
      latest_cust.is_sent,
      latest_cust."time",
      latest_cust.occurred_at,
      latest_cust.time_th,
      latest_cust.message_time_display,
      latest_cust.customer_message_time_th,
      latest_cust.page_message_time_th,
      latest_cust.has_attachment,
      latest_cust.attachment_type,
      latest_cust.preview,
      latest_cust.source_lane,
      latest_cust.sync_status
    from
      latest_cust
    union all
    select
      latest_pg.source_table,
      latest_pg.message_row_id,
      latest_pg.page_id,
      latest_pg.page_name,
      latest_pg.portal_key,
      latest_pg.thread_id,
      latest_pg.customer_id,
      latest_pg.customer_name,
      latest_pg.recipient_id,
      latest_pg.facebook_name,
      latest_pg.profile_picture_url,
      latest_pg.phone,
      latest_pg.message_id,
      latest_pg.dedupe_key,
      latest_pg.chat_link_key,
      latest_pg.tracking_number,
      latest_pg.drakside_tracking_message,
      latest_pg.facebook_tracking_message,
      latest_pg.facebook_tracking_status,
      latest_pg.facebook_tracking_sent_at,
      latest_pg.parcel_status_emoji,
      latest_pg.speaker,
      latest_pg.is_sent,
      latest_pg."time",
      latest_pg.occurred_at,
      latest_pg.time_th,
      latest_pg.message_time_display,
      latest_pg.customer_message_time_th,
      latest_pg.page_message_time_th,
      latest_pg.has_attachment,
      latest_pg.attachment_type,
      latest_pg.preview,
      latest_pg.source_lane,
      latest_pg.sync_status
    from
      latest_pg
  ),
  latest_room_activity as (
    select distinct
      on (both_sides.page_id, both_sides.thread_id) both_sides.source_table,
      both_sides.message_row_id,
      both_sides.page_id,
      both_sides.page_name,
      both_sides.portal_key,
      both_sides.thread_id,
      both_sides.customer_id,
      both_sides.customer_name,
      both_sides.recipient_id,
      both_sides.facebook_name,
      both_sides.profile_picture_url,
      both_sides.phone,
      both_sides.message_id,
      both_sides.dedupe_key,
      both_sides.chat_link_key,
      both_sides.tracking_number,
      both_sides.drakside_tracking_message,
      both_sides.facebook_tracking_message,
      both_sides.facebook_tracking_status,
      both_sides.facebook_tracking_sent_at,
      both_sides.parcel_status_emoji,
      both_sides.speaker,
      both_sides.is_sent,
      both_sides."time",
      both_sides.occurred_at,
      both_sides.time_th,
      both_sides.message_time_display,
      both_sides.customer_message_time_th,
      both_sides.page_message_time_th,
      both_sides.has_attachment,
      both_sides.attachment_type,
      both_sides.preview,
      both_sides.source_lane,
      both_sides.sync_status
    from
      both_sides
    order by
      both_sides.page_id,
      both_sides.thread_id,
      both_sides.occurred_at desc nulls last,
      both_sides.message_row_id desc,
      (
        both_sides.source_table = 'Cust_Chat⭐BINARY_xXx_STAR'::text
      ) desc
  )
select
  source_table,
  message_row_id,
  page_id,
  page_name,
  portal_key,
  thread_id,
  customer_id,
  customer_name,
  recipient_id,
  facebook_name,
  profile_picture_url,
  phone,
  message_id,
  dedupe_key,
  chat_link_key,
  tracking_number,
  drakside_tracking_message,
  facebook_tracking_message,
  facebook_tracking_status,
  facebook_tracking_sent_at,
  parcel_status_emoji,
  speaker,
  is_sent,
  "time",
  occurred_at,
  time_th,
  message_time_display,
  customer_message_time_th,
  page_message_time_th,
  has_attachment,
  attachment_type,
  preview,
  source_lane,
  sync_status
from
  latest_room_activity
order by
  occurred_at desc nulls last,
  message_row_id desc;

create or replace view public."🌠BINARY_xXx_CHAT_HUB_AFTER_14_TODAY" as
select
  source_table,
  message_row_id,
  page_id,
  page_name,
  portal_key,
  thread_id,
  customer_id,
  customer_name,
  recipient_id,
  facebook_name,
  profile_picture_url,
  phone,
  message_id,
  dedupe_key,
  chat_link_key,
  tracking_number,
  drakside_tracking_message,
  facebook_tracking_message,
  facebook_tracking_status,
  facebook_tracking_sent_at,
  parcel_status_emoji,
  speaker,
  is_sent,
  "time",
  occurred_at,
  time_th,
  message_time_display,
  customer_message_time_th,
  page_message_time_th,
  has_attachment,
  attachment_type,
  preview,
  source_lane,
  sync_status
from
  "🌠BINARY_xXx_CHAT_HUB" as hub
cross join lateral (
  select now() AT TIME ZONE 'Asia/Bangkok'::text as local_now
) as bangkok_clock
cross join lateral (
  select case
    when bangkok_clock.local_now::time < time '14:00:00'
      then date_trunc('day'::text, bangkok_clock.local_now) - '10:00:00'::interval
    else date_trunc('day'::text, bangkok_clock.local_now) + '14:00:00'::interval
  end as start_local
) as business_window
where
  hub.occurred_at >= (business_window.start_local AT TIME ZONE 'Asia/Bangkok'::text)
  and hub.occurred_at < ((business_window.start_local + '24 hours'::interval) AT TIME ZONE 'Asia/Bangkok'::text)
order by
  hub.occurred_at desc nulls last,
  hub.message_row_id desc nulls last;


-- 05 · PHONE-BASED PARCEL LOOKUP RPC
-- ค้นพัสดุจากเบอร์ใน phone_number หรือ order_phone ของ public.parcels
-- ใช้ RPC เดียวกับหน้าเช็กเลขพัสดุ; ต้องมี public.parcels และคอลัมน์ทั้งสองจาก Room 3
create or replace function public.FUNCTION_get_parcel_by_phone_v2(search_phone text)
returns json
language plpgsql
security invoker
set search_path = public
as $$
declare
  normalized_phone text;
  result_records json;
begin
  normalized_phone :=
    pg_catalog.regexp_replace(
      coalesce(search_phone, ''),
      '[^0-9]',
      '',
      'g'
    );

  if pg_catalog.length(normalized_phone) <> 10 then
    return pg_catalog.json_build_object(
      'success', false,
      'reason', 'กรุณากรอกเบอร์โทรศัพท์ 10 หลัก'
    );
  end if;

  select coalesce(
    pg_catalog.json_agg(
      pg_catalog.to_jsonb(q)
      order by q.pickup_date desc nulls last, q.id desc
    ),
    '[]'::json
  )
  into result_records
  from (
    select
      id,
      pickup_date,
      tracking_number,
      consignee,
      cod_amount
    from public.parcels
    where
      pg_catalog.regexp_replace(
        coalesce(phone_number::text, ''),
        '[^0-9]',
        '',
        'g'
      ) = normalized_phone
      or pg_catalog.regexp_replace(
        coalesce(order_phone::text, ''),
        '[^0-9]',
        '',
        'g'
      ) = normalized_phone
    order by pickup_date desc nulls last, id desc
    limit 50
  ) as q;

  if pg_catalog.json_array_length(result_records) = 0 then
    return pg_catalog.json_build_object(
      'success', false,
      'reason', 'ไม่พบข้อมูลพัสดุ'
    );
  end if;

  return pg_catalog.json_build_object(
    'success', true,
    'data', result_records
  );
end;
$$;
