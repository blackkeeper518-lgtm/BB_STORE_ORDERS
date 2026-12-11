// ROOM2 · n8n Code node
// NEW MESSAGE ALERT · compatible with CHAT MINIMAL V5

function text(value) {
  return String(value ?? "").trim();
}

return items
  .filter(item => {
    const row = item.json ?? {};
    return text(row.speaker).toLowerCase() === "customer" && Boolean(text(row.message_id) || text(row.dedupe_key));
  })
  .map(item => {
    const row = item.json ?? {};
    const messageText = text(row.customer_message_text);
    const messageKey = text(row.message_id) || text(row.dedupe_key);
    const alertDedupeKey = `message|${text(row.page_id)}|${text(row.thread_id)}|${messageKey}`;

    return {
      json: {
        dedupe_key: alertDedupeKey,
        alert_type: "new_message",
        page_id: row.page_id ?? null,
        page_name: row.page_name ?? null,
        thread_id: row.thread_id ?? null,
        facebook_name: row.facebook_name ?? row.customer_name ?? null,
        preview: messageText.slice(0, 120),
        order_number: null,
        occurred_at: row.occurred_at ?? null,
        alert_time_display: row.message_time_display ?? null,
      },
    };
  });
