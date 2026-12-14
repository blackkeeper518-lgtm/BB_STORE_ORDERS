import { beforeEach, describe, expect, it, vi } from "vitest";

const testState = vi.hoisted(() => ({
  calls: [] as Array<Record<string, unknown>>,
  rows: [] as any[],
}));

vi.mock("./server-project-client", () => ({
  cacheServerProjectStatus: vi.fn(),
  clearLegacyBrowserSupabaseSettings: vi.fn(),
  createServerSupabaseClient: vi.fn(() => ({
    from(table: string) {
      testState.calls.push({ table });
      const builder: any = {
        select(columns: string) {
          testState.calls.push({ select: columns });
          return builder;
        },
        order(column: string, options: { ascending?: boolean; nullsFirst?: boolean }) {
          testState.calls.push({ order: { column, options } });
          return builder;
        },
        limit(value: number) {
          testState.calls.push({ limit: value });
          return Promise.resolve({ data: testState.rows, error: null });
        },
      };
      return builder;
    },
  })),
  getCachedServerProjectStatus: vi.fn(() => null),
  projectApi: {},
}));

import { readCanonicalOrders } from "./canonical";

beforeEach(() => {
  testState.calls = [];
  testState.rows = [];
});

describe("canonical order reads", () => {
  it("orders the capped HERMES read by order_time_display, then sorts by display time", async () => {
    testState.rows = [
      {
        upsert_key: "older",
        order_number: "ORD-OLD",
        order_time_display: "21/11/69 23:43:15",
      },
      {
        upsert_key: "newer",
        order_number: "ORD-NEW",
        order_time_display: "23/11/69 03:07:37",
      },
    ];

    const result = await readCanonicalOrders();

    expect(result.orders.map((row) => row.upsert_key)).toEqual(["newer", "older"]);
    expect(testState.calls).toEqual([
      { table: "🌌MULTIVERSE_xXx_NEXUS" },
      { select: "upsert_key,source_table,express_send_route,chat_link_key,threadId,order_date,order_time,order_time_display,page_id,page_name,order_number,order_number_display,cod_amount,expected_cod,customer_name,facebook_name,phone,extracted_phone,order_fibo_product,display_for_packer,manus_for_packer,final_order_qty,extracted_text_qty,qty_display_th,mapping_status,address_fibo_selected_clean,final_address_for_bill,address_display_packer,district,amphoe,province,zipcode,shipping_carrier,original,telegram_message,telegram_copy_text,customer_change_summary,customer_quantity_previous,customer_quantity_current,telegram_message_web,telegram_change_alert_web,telegram_change_alert,pre_save_change_group_key,customer_change_audit_group_key,delivery_status,sent_at,telegram_status,telegram_sent_at,audit_flags,category,stock_notice,risk_header_override_active,risk_header_override" },
      { order: { column: "order_time_display", options: { ascending: false, nullsFirst: false } } },
      { limit: 250 },
    ]);
  });
});
