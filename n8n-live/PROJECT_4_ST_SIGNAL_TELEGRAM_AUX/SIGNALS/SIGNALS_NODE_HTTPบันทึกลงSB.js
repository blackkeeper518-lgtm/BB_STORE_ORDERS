{
  "nodes": [
    {
      "parameters": {
        "method": "POST",
        "url": "=https://efieodrwkmpcxftnlaqx.supabase.co/rest/v1/parcels?tracking_number=eq.{{ $('⛓️THE DEAD INTERSECTION1').item.json.tracking_number}}",
        "sendHeaders": true,
        "headerParameters": {
          "parameters": [
            {
              "name": "apikey",
              "value": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVmaWVvZHJ3a21wY3hmdG5sYXF4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5Mzg2NDExMiwiZXhwIjoyMTA5NDQwMTEyfQ.2QPueeHKAAfb-tYDiA_c7xDvlkwTNVehZ9qPQqR8Mo4"
            },
            {
              "name": "Authorization",
              "value": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVmaWVvZHJ3a21wY3hmdG5sYXF4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5Mzg2NDExMiwiZXhwIjoyMTA5NDQwMTEyfQ.2QPueeHKAAfb-tYDiA_c7xDvlkwTNVehZ9qPQqR8Mo4"
            },
            {
              "name": "Prefer",
              "value": "resolution=merge-duplicates,return=representation"
            },
            {
              "name": "on_conflict",
              "value": "tracking_number"
            }
          ]
        },
        "sendBody": true,
        "specifyBody": "json",
        "jsonBody": "={{ JSON.stringify({\n  tracking_number:\n    $('⛓️THE DEAD INTERSECTION1').item.json.tracking_number\n    ?? $json.tracking_number\n    ?? undefined,\n  facebook_tracking_status: '⚡SENT',\n  facebook_tracking_sent_at: $now.toISO(),\n  parcel_status_emoji: '⚡SENT',\n  facebook_tracking_message:\n    $('⛓️THE DEAD INTERSECTION1').item.json.facebook_tracking_message\n    ?? undefined,\n  drakside_tracking_message:\n    $('⛓️THE DEAD INTERSECTION1').item.json.drakside_tracking_message\n    ?? undefined,\n  fb_tracking_message_for_web:\n    $('⛓️THE DEAD INTERSECTION1').item.json.fb_tracking_message_for_web\n    ?? $('⛓️THE DEAD INTERSECTION1').item.json.facebook_tracking_message\n    ?? undefined,\n  ds_tracking_message_for_web:\n    $('⛓️THE DEAD INTERSECTION1').item.json.ds_tracking_message_for_web\n    ?? $('⛓️THE DEAD INTERSECTION1').item.json.drakside_tracking_message\n    ?? undefined,\n  chat_link_key:\n    $('⛓️THE DEAD INTERSECTION1').item.json.chat_link_key\n    ?? undefined,\n  upsert_key:\n    $('⛓️THE DEAD INTERSECTION1').item.json.upsert_key\n    ?? undefined,\n  recipient_id:\n    $('⛓️THE DEAD INTERSECTION1').item.json.recipient_id\n    ?? undefined,\n  page_id:\n    $('⛓️THE DEAD INTERSECTION1').item.json.page_id\n    ?? undefined,\n  page_name:\n    $('⛓️THE DEAD INTERSECTION1').item.json.page_name\n    ?? undefined,\n  message_id:\n    $('⛓️THE DEAD INTERSECTION1').item.json.message_id\n    ?? undefined,\n  portal_key:\n    $('⛓️THE DEAD INTERSECTION1').item.json.portal_key\n    ?? undefined,\n  order_number:\n    $('⛓️THE DEAD INTERSECTION1').item.json.order_number\n    ?? undefined,\n  consignee:\n    $('⛓️THE DEAD INTERSECTION1').item.json.consignee\n    ?? undefined,\n  phone_number:\n    $('⛓️THE DEAD INTERSECTION1').item.json.phone_number\n    ?? undefined,\n  address:\n    $('⛓️THE DEAD INTERSECTION1').item.json.address\n    ?? undefined,\n  cod_amount:\n    $('⛓️THE DEAD INTERSECTION1').item.json.cod_amount\n    ?? undefined,\n  source_lane: '🌌BB_TRACKING'\n}) }}\n",
        "options": {
          "timeout": 120000
        }
      },
      "id": "f6f96ea0-cfd4-4e81-8739-dbd771dfd6c6",
      "name": "parcels",
      "type": "n8n-nodes-base.httpRequest",
      "typeVersion": 4.2,
      "position": [
        -7328,
        14800
      ],
      "retryOnFail": false,
      "alwaysOutputData": false,
      "executeOnce": false
    }
  ],
  "connections": {},
  "pinData": {},
  "meta": {
    "templateCredsSetupCompleted": true,
    "instanceId": "f4fcccb61c84d5d75854e90735e6c1d4dc7f96a459bba4b39bf25fd07d0f4e26"
  }
}