DROP VIEW IF EXISTS public."🌟GENESIS_xXx_HISTORY";

CREATE VIEW public."🌟GENESIS_xXx_HISTORY"
AS
SELECT c.*
FROM public."🌌MULTIVERSE_xXx_NEXUS" AS c
WHERE (
    c."telegram_sent_at" IS NOT NULL
    OR upper(btrim(COALESCE(c."telegram_status", ''::text))) = ANY (
      ARRAY[
        'SENT'::text,
        'DELIVERED'::text,
        'SENT_TO_TELEGRAM'::text
      ]
    )
    OR upper(btrim(COALESCE(c."delivery_status", ''::text))) = ANY (
      ARRAY[
        'SENT'::text,
        'DELIVERED'::text,
        'SENT_TO_TELEGRAM'::text
      ]
    )
  )
  AND NOT (
    btrim(COALESCE(c."source_table", ''::text)) =
      '🌀SINGULARITY_xXx_EXCHANGE'::text
    AND btrim(COALESCE(c."express_send_route", ''::text)) = '🟠'::text
  );
