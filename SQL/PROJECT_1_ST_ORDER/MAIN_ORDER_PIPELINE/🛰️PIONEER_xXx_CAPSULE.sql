DROP VIEW IF EXISTS public."🛰️PIONEER_xXx_CAPSULE";

CREATE VIEW public."🛰️PIONEER_xXx_CAPSULE"
AS
SELECT c.*
FROM public."🌌MULTIVERSE_xXx_NEXUS" AS c
WHERE c."telegram_sent_at" IS NULL
  AND upper(btrim(COALESCE(c."telegram_status", ''::text))) <> ALL (
    ARRAY[
      'SENT🔥'::text,
      'DELIVERED'::text,
      'SENT_TO_TELEGRAM'::text
    ]
  );
