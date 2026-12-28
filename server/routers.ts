import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { COOKIE_NAME } from "../shared/const";
import { sendMetaMessage } from "./meta";
import { canStaffExecuteProjectQuery, canStaffUpdateInventoryQuantity, canStaffUploadVaultStorage, checkChatConnection, checkServerProject, deleteChatPage, executeProjectQuery, executeVaultStorage, fetchChatMessageRows, fetchChatMessageRowsBefore, fetchChatNotificationRows, fetchChatPages, fetchChatRecentActivity, fetchChatRoomSnapshot, fetchChatOrderInboxCurrent, fetchMobileEclipseOrderInbox, fetchMobileEclipseTrackingInbox, fetchChatThreadRows, fetchChatThreadRowsPage, fetchParcelMappingQueue, fetchPackingHistory, fetchPackingQueue, getServerProjectStatus, lookupParcelByPhone, markOrderPacked, searchChatOrderInbox, searchChatTrackingMessages, searchMobileParcels, searchRoom3OrderRecords, purgeOldParcels, recordOutgoingChatMessage, room2EventTimeFields, saveChatPage, setChatPageAppStatus, setChatPageWebStatus, supabaseDelete, supabaseGet, supabasePatch, supabasePost, unmarkOrderPacked, fetchChatProductHighlights, saveChatProductHighlights } from "./supabase";
import { checkLineConnection, fetchLineConversations, fetchLineMessages, sendLineText } from "./line";
import * as db from "./db";
import { generateOrderSummary } from "./order-summary";
import { lookupPublicParcelByPhone } from "./supabase";
import { searchChatHistoryRooms } from "./supabase";

const ownerId = (ctx: { user: { id: number } | null }) => ctx.user?.id ?? 0;
const kind = z.enum(["code", "sql", "workflow", "document", "config", "other"]);
function requireServerChatConfig() {
  const credentials = {
    url: process.env.CHAT_SUPABASE_URL?.trim() ?? "",
    serviceRoleKey: process.env.CHAT_SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "",
  };
  if (!credentials.url || !credentials.serviceRoleKey) throw new Error("ยังไม่ได้ตั้งค่า CHAT_SUPABASE_URL และ CHAT_SUPABASE_SERVICE_ROLE_KEY บน Render");
  return credentials;
}
async function persistOutgoingChatBestEffort(
  input: Parameters<typeof recordOutgoingChatMessage>[0],
  credentials?: Parameters<typeof recordOutgoingChatMessage>[1],
) {
  try { await recordOutgoingChatMessage(input, credentials); return true; }
  catch (error) { console.error("[chat] outgoing write-back failed after Meta accepted message", error); return false; }
}
async function persistLocalChatBestEffort(input: Parameters<typeof db.saveChatMessage>[0]) {
  if (!process.env.DATABASE_URL?.trim()) return;
  try { await db.saveChatMessage(input); }
  catch (error) { console.error("[chat] local audit write skipped after Meta accepted message", error); }
}

export const appRouter = router({
  health: publicProcedure.query(() => ({ ok: true, service: "drakside-system", time: new Date().toISOString() })),

  orders: router({
    mobileEclipseInbox: protectedProcedure.query(() => fetchMobileEclipseOrderInbox()),
    generateSummary: protectedProcedure.input(z.object({ rawText: z.string().trim().min(1).max(12000), customerName: z.string().optional(), product: z.string().optional(), cod: z.string().optional(), pageId: z.string().optional(), threadId: z.string().optional() })).mutation(async ({ input, ctx }) => {
      const startedAt = performance.now();
      const summary = generateOrderSummary(input);
      const total = Math.max(0, Math.round(performance.now() - startedAt));
      const timingMs = { total, parse: total, dataLookup: null, audit: null };
      try {
        await db.createAuditLog({ actorUserId: ctx.user?.id, actorName: ctx.user?.name, action: "ORDER_SUMMARY_GENERATED", entityType: "order_summary", entityId: summary.orderNumber, pageId: input.pageId, threadId: input.threadId, metadata: { orderNumber: summary.orderNumber, timingMs, source: "NIGHTOPS" } });
      } catch (error) { console.error("[nightops] summary audit write failed", error); }
      return { ...summary, timingMs };
    }),
    summaryTimings: protectedProcedure.input(z.object({ limit: z.number().int().min(1).max(200).default(50) })).query(async ({ input }) => {
      const rows = await db.listAuditLogs(Math.min(input.limit, 200), "ORDER_SUMMARY_GENERATED");
      return rows.map(row => {
        let metadata: Record<string, unknown> = {};
        try { metadata = row.metadataJson ? JSON.parse(row.metadataJson) as Record<string, unknown> : {}; } catch { metadata = {}; }
        return { id: row.id, createdAt: row.createdAt, orderNumber: String(metadata.orderNumber ?? row.entityId ?? ""), pageId: row.pageId, threadId: row.threadId, metadata };
      });
    }),
  }),

  packing: router({
    queue: protectedProcedure.input(z.object({ search: z.string().trim().max(200).default("") }).optional()).query(({ input }) => fetchPackingQueue(input?.search ?? "")),
    history: protectedProcedure.input(z.object({ search: z.string().trim().max(200).default("") }).optional()).query(({ input }) => fetchPackingHistory(input?.search ?? "")),
    markPacked: protectedProcedure.input(z.object({ upsertKey: z.string().trim().min(1).max(300), orderNumber: z.string().trim().max(160).nullable().optional() })).mutation(({ input, ctx }) => markOrderPacked(input.upsertKey, input.orderNumber ?? null, ctx.user?.name ?? null)),
    unmarkPacked: adminProcedure.input(z.object({ upsertKey: z.string().trim().min(1).max(300) })).mutation(({ input }) => unmarkOrderPacked(input.upsertKey)),
  }),

  auth: router({
    me: publicProcedure.query(({ ctx }) => ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => { (ctx.res as any).clearCookie(COOKIE_NAME, { maxAge: -1, httpOnly: true, secure: true, sameSite: "none", path: "/" }); return { success: true }; }),
  }),

  projects: router({
    status: publicProcedure.query(() => getServerProjectStatus()),
    check: adminProcedure.input(z.object({ project: z.enum(["main", "tracking", "parcel", "vault", "chat", "room5"]) })).query(({ input }) => checkServerProject(input.project)),
    parcelLookup: protectedProcedure.input(z.object({ phone: z.string().trim().min(10).max(24) })).mutation(({ input }) => lookupParcelByPhone(input.phone)),
    chatTrackingLookup: protectedProcedure.input(z.object({ phone: z.string().trim().min(10).max(24), surface: z.enum(["web", "mobile"]).optional() })).query(({ input }) => searchChatTrackingMessages(input.phone, input.surface ?? "web")),
    execute: protectedProcedure.input(z.object({
      project: z.enum(["main", "tracking", "parcel", "vault", "chat", "room5"]),
      table: z.string().trim().min(1).max(160),
      method: z.enum(["GET", "HEAD", "POST", "PATCH", "DELETE"]),
      params: z.record(z.string(), z.string()).optional(),
      body: z.unknown().optional(),
      prefer: z.enum(["return=representation", "return=minimal", "resolution=merge-duplicates,return=representation", "resolution=merge-duplicates,return=minimal", "count=exact", "count=exact,return=representation", "count=exact,return=minimal", "resolution=merge-duplicates,return=representation,count=exact"]).optional(),
    }).refine(input => Object.keys(input.params ?? {}).length <= 32, "Too many query parameters")).mutation(({ input, ctx }) => {
      if (ctx.user.role !== "admin" && !canStaffExecuteProjectQuery(input) && !canStaffUpdateInventoryQuantity(input)) throw new TRPCError({ code: "FORBIDDEN", message: "This Supabase query is not enabled for staff" });
      return executeProjectQuery(input);
    }),
    storage: protectedProcedure.input(z.object({
      operation: z.enum(["upload", "remove", "signed", "public", "download"]),
      bucket: z.string().trim().min(1).max(100),
      path: z.string().max(500).optional(),
      paths: z.array(z.string().max(500)).max(100).optional(),
      contentBase64: z.string().max(24_000_000).optional(),
      contentType: z.string().max(160).optional(),
      upsert: z.boolean().optional(),
      expiresIn: z.number().int().min(60).max(3600).optional(),
    })).mutation(({ input, ctx }) => {
      if (ctx.user.role !== "admin" && !canStaffUploadVaultStorage(input)) throw new TRPCError({ code: "FORBIDDEN", message: "Staff can only upload chat and Order Deck images" });
      return executeVaultStorage(input);
    }),
  }),

  chat: router({
    productHighlights: protectedProcedure.query(() => fetchChatProductHighlights("SNIPER_ORDERS")),
    saveProductHighlights: adminProcedure.input(z.object({ productNames: z.array(z.string().trim().min(1).max(120)).max(30) })).mutation(({ input }) => saveChatProductHighlights("SNIPER_ORDERS", input.productNames)),
    configured: publicProcedure.query(({ ctx }) => ({ configured: Boolean(process.env.CHAT_SUPABASE_URL?.trim() && process.env.CHAT_SUPABASE_SERVICE_ROLE_KEY?.trim()) })),
    // Connection test only verifies the configured Supabase objects. Reading rooms
    // and sending replies remain protected below, but saving/testing config must not
    // redirect an admin away when an auth session has expired.
    connection: publicProcedure.query(({ ctx }) => checkChatConnection(requireServerChatConfig())),
    pages: protectedProcedure.query(({ ctx }) => fetchChatPages(requireServerChatConfig())),
    savePage: adminProcedure.input(z.object({ pageId: z.string().trim().min(1), pageName: z.string().trim().min(1), accessToken: z.string().optional(), enabledMobile: z.boolean().default(true), enabledWeb: z.boolean().default(true) })).mutation(({ input }) => saveChatPage(input, requireServerChatConfig())),
    deletePage: adminProcedure.input(z.object({ pageId: z.string().trim().min(1) })).mutation(({ input }) => deleteChatPage(input.pageId, requireServerChatConfig())),
    setPageAppStatus: protectedProcedure.input(z.object({ pageId: z.string().min(1), enabled: z.boolean() })).mutation(({ input, ctx }) => setChatPageAppStatus(input.pageId, input.enabled, requireServerChatConfig())),
    setPageWebStatus: protectedProcedure.input(z.object({ pageId: z.string().min(1), enabled: z.boolean() })).mutation(({ input, ctx }) => setChatPageWebStatus(input.pageId, input.enabled, requireServerChatConfig())),
    threads: protectedProcedure.input(z.object({ surface: z.enum(["web", "mobile"]).default("web") }).optional()).query(({ input, ctx }) => fetchChatThreadRows(requireServerChatConfig(), input?.surface ?? "web")),
    threadsPage: protectedProcedure.input(z.object({ surface: z.enum(["web", "mobile"]).default("mobile"), limit: z.number().int().min(1).max(500).default(100), afterOccurredAt: z.string().datetime({ offset: true }).nullable().optional() })).query(({ input }) => fetchChatThreadRowsPage({ limit: input.limit, afterOccurredAt: input.afterOccurredAt }, requireServerChatConfig())),
    searchHistoryRooms: protectedProcedure.input(z.object({ term: z.string().trim().min(2).max(160) })).query(({ input }) => searchChatHistoryRooms(input.term, requireServerChatConfig())),
    currentInbox: protectedProcedure.query(() => fetchChatOrderInboxCurrent(requireServerChatConfig())),
    searchOrderInbox: protectedProcedure.input(z.object({ term: z.string().trim().min(3).max(160) })).query(({ input }) => searchChatOrderInbox(input.term, requireServerChatConfig())),
    roomSnapshot: protectedProcedure.input(z.object({ pageId: z.string().min(1), threadId: z.string().min(1) })).query(({ input }) => fetchChatRoomSnapshot(input, requireServerChatConfig())),
    recentActivity: protectedProcedure.input(z.object({ afterCustomerRowId: z.string().regex(/^\d+$/).nullable(), afterPageRowId: z.string().regex(/^\d+$/).nullable() })).query(({ input }) => fetchChatRecentActivity({ afterCustomerRowId: input.afterCustomerRowId ?? null, afterPageRowId: input.afterPageRowId ?? null }, requireServerChatConfig())),
    pollNotifications: protectedProcedure.input(z.object({ afterRowId: z.string().regex(/^\d+$/).nullable(), includeOrderBaseline: z.boolean().optional() })).mutation(({ input, ctx }) => fetchChatNotificationRows(input.afterRowId, requireServerChatConfig(), input.includeOrderBaseline ?? false)),
    messages: protectedProcedure.input(z.object({ pageId: z.string().min(1), threadId: z.string().min(1), surface: z.enum(["web", "mobile"]).default("web") })).query(({ input, ctx }) => fetchChatMessageRows(input, requireServerChatConfig(), input.surface)),
    messagesOlder: protectedProcedure.input(z.object({ pageId: z.string().min(1), threadId: z.string().min(1), beforeCustomerRowId: z.string().regex(/^\d+$/), beforePageRowId: z.string().regex(/^\d+$/) })).query(({ input }) => fetchChatMessageRowsBefore(input, requireServerChatConfig())),
    sendReply: protectedProcedure.input(z.object({ pageId: z.string(), pageName: z.string().optional(), facebookName: z.string().optional(), portalKey: z.string().optional(), chatLinkKey: z.string().optional(), threadId: z.string(), recipientId: z.string(), text: z.string().optional(), imageUrl: z.string().optional(), imageSendUrl: z.string().optional(), imageUrls: z.array(z.string().url()).max(4).optional(), stickerId: z.string().optional(), surface: z.enum(["web", "mobile"]).default("web") })).mutation(async ({ input, ctx }) => {
      const credentials = requireServerChatConfig();
      const text = input.text?.trim() || "";
      const imageUrl = input.imageUrl?.trim() || "";
      const imageSendUrl = input.imageSendUrl?.trim() || imageUrl;
      const imageUrls = (input.imageUrls ?? []).map(url => url.trim()).filter(Boolean).slice(0, 4);
      const imagesToSend = imageUrls.length ? imageUrls : (imageSendUrl ? [imageSendUrl] : []);
      const outgoing: Array<{ text?: string; imageUrl?: string; stickerId?: string; result?: Awaited<ReturnType<typeof sendMetaMessage>> }> = [];
      if (text) outgoing.push({ text });
      imagesToSend.forEach(url => outgoing.push({ imageUrl: url }));
      if (!outgoing.length) outgoing.push({ stickerId: input.stickerId });
      let finalResult: Awaited<ReturnType<typeof sendMetaMessage>> | undefined;
      let chatHistoryPersisted = true;
      let finalEventTime: ReturnType<typeof room2EventTimeFields> | null = null;
      for (const item of outgoing) {
        try {
          const result = await sendMetaMessage({ pageId: input.pageId, recipientId: input.recipientId, text: item.text, imageUrl: item.imageUrl, stickerId: item.stickerId, surface: input.surface ?? "web" }, credentials);
          item.result = result;
          finalResult = result;
        } catch (error) {
          if (outgoing.some(sent => sent.result)) {
            throw new Error(`ส่งข้อความแล้ว แต่ส่งรูปไม่สำเร็จ: ${error instanceof Error ? error.message : String(error)}`);
          }
          throw error;
        }
        const result = finalResult;
        if (!result) throw new Error("Meta did not return a message result");
        const occurredAt = new Date();
        finalEventTime = room2EventTimeFields(occurredAt);
        chatHistoryPersisted = (await persistOutgoingChatBestEffort({ portalKey: input.portalKey, chatLinkKey: input.chatLinkKey, pageId: input.pageId, pageName: input.pageName, facebookName: input.facebookName, threadId: input.threadId, recipientId: input.recipientId, messageId: result.message_id, text: item.text || (item.imageUrl ? "📷 ส่งรูปภาพ" : undefined), imageUrl: item.imageUrl, occurredAt }, credentials)) && chatHistoryPersisted;
        void persistLocalChatBestEffort({ pageId: input.pageId, threadId: input.threadId, senderId: input.pageId, senderType: "page", direction: "outbound", text: item.text || (item.imageUrl ? "📷 ส่งรูปภาพ" : undefined), attachments: item.imageUrl ? [{ url: item.imageUrl }] : undefined, adminUserId: ctx.user?.id, providerMessageId: result.message_id });
        void db.createAuditLog({ actorUserId: ctx.user.id, actorName: ctx.user.name, action: "CHAT_REPLY_SENT", entityType: "chat_message", entityId: result.message_id, pageId: input.pageId, threadId: input.threadId, metadata: { deviceId: ctx.adminDeviceId || null, userAgent: ctx.userAgent || null, hasText: Boolean(item.text), hasImage: Boolean(item.imageUrl) } });
      }
      if (!finalResult) throw new Error("ไม่มีข้อความหรือรูปภาพสำหรับส่ง");
      return { ...finalResult, chatHistoryPersisted, sentBy: ctx.user?.name ?? null, ...(finalEventTime ?? {}) };
    }),
  }),

  line: router({
    channels: adminProcedure.query(async () => {
      const rows = await supabaseGet<Array<Record<string, unknown>>>("line_channels?select=id,channel_id,channel_name,oa_id,is_active,status,status_web,created_at,updated_at&order=created_at.desc", "chat", requireServerChatConfig());
      return rows.map(row => ({ ...row, hasToken: Boolean(row.channel_access_token) }));
    }),
    saveChannel: adminProcedure.input(z.object({ id: z.number().int().positive().optional(), channelId: z.string().trim().min(1).max(100), channelName: z.string().trim().min(1).max(160), oaId: z.string().trim().min(1).max(160), accessToken: z.string().trim().max(1000).optional(), channelSecret: z.string().trim().max(500).optional(), isActive: z.boolean().default(true), isWebActive: z.boolean().default(true) })).mutation(async ({ input }) => {
      const body: Record<string, unknown> = { channel_id: input.channelId, channel_name: input.channelName, oa_id: input.oaId, is_active: input.isActive, status: input.isActive ? "ON" : "OFF", status_web: input.isWebActive ? "ON" : "OFF", updated_at: new Date().toISOString() };
      if (input.accessToken) body.channel_access_token = input.accessToken;
      if (input.channelSecret) body.channel_secret = input.channelSecret;
      const credentials = requireServerChatConfig();
      if (input.id) return (await supabasePatch<Array<Record<string, unknown>>>(`line_channels?id=eq.${input.id}`, body, "chat", credentials))[0] ?? null;
      if (!input.accessToken) throw new Error("เพิ่ม LINE ใหม่ต้องใส่ Channel Access Token");
      if (!input.channelSecret) throw new Error("เพิ่ม LINE ใหม่ต้องใส่ Channel Secret");
      return (await supabasePost<Array<Record<string, unknown>>>("line_channels", { ...body, channel_access_token: input.accessToken, channel_secret: input.channelSecret }, "chat", "return=representation", credentials))[0] ?? null;
    }),
    testChannel: adminProcedure.input(z.object({ oaId: z.string().trim().min(1) })).query(({ input }) => checkLineConnection(input.oaId, requireServerChatConfig())),
    toggleChannel: adminProcedure.input(z.object({ id: z.number().int().positive(), isActive: z.boolean(), scope: z.enum(["app", "web"]).default("app") })).mutation(({ input }) => supabasePatch(`line_channels?id=eq.${input.id}`, input.scope === "web" ? { status_web: input.isActive ? "ON" : "OFF", updated_at: new Date().toISOString() } : { is_active: input.isActive, status: input.isActive ? "ON" : "OFF", updated_at: new Date().toISOString() }, "chat", requireServerChatConfig())),
    deleteChannel: adminProcedure.input(z.object({ id: z.number().int().positive() })).mutation(({ input }) => supabaseDelete(`line_channels?id=eq.${input.id}`, "chat", requireServerChatConfig())),
    status: protectedProcedure.input(z.object({ oaId: z.string().optional(), surface: z.enum(["web", "mobile"]).default("web") }).optional()).query(({ input, ctx }) => checkLineConnection(input?.oaId, requireServerChatConfig())),
    conversations: protectedProcedure.input(z.object({ surface: z.enum(["web", "mobile"]).default("web") }).optional()).query(({ input, ctx }) => fetchLineConversations(requireServerChatConfig(), input?.surface ?? "web")),
    messages: protectedProcedure.input(z.object({ conversationId: z.string().min(1), lineUserId: z.string().min(1), oaId: z.string().optional(), surface: z.enum(["web", "mobile"]).default("web") })).query(({ input, ctx }) => fetchLineMessages(input.conversationId, input.lineUserId, input.oaId ?? "", requireServerChatConfig())),
    send: protectedProcedure.input(z.object({ lineUserId: z.string().min(1), oaId: z.string().optional(), text: z.string().trim().min(1).max(5000), surface: z.enum(["web", "mobile"]).default("web") })).mutation(({ input, ctx }) => sendLineText(input.lineUserId, input.text, input.oaId, requireServerChatConfig())),
  }),

  parcels: router({
    mobileInbox: protectedProcedure.query(() => fetchMobileEclipseTrackingInbox()),
    mobileSearch: protectedProcedure.input(z.object({ term: z.string().trim().min(1).max(160) })).query(({ input }) => searchMobileParcels(input.term)),
    searchOrderRecords: protectedProcedure.input(z.object({ term: z.string().trim().min(3).max(160) })).query(({ input }) => searchRoom3OrderRecords(input.term)),
    publicLookup: publicProcedure.input(z.object({ phone: z.string().trim().min(1).max(24) })).mutation(async ({ input }) => {
      const normalized = input.phone.replace(/\D/g, "");
      if (!/^0\d{9}$/.test(normalized)) return { success: false, reason: "กรุณากรอกเบอร์โทรศัพท์ 10 หลัก" };
      try {
        return await lookupPublicParcelByPhone(normalized);
      } catch (error) {
        console.error("[parcel lookup] public RPC failed:", error instanceof Error ? error.message : "unknown error");
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "ระบบค้นหาพัสดุขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง" });
      }
    }),
    mappingQueue: adminProcedure.input(z.object({ status: z.enum(["all", "ready", "over24", "over48", "sent"]).default("all"), limit: z.number().int().min(1).max(500).default(300), offset: z.number().int().min(0).max(100_000).default(0) })).query(({ input }) => fetchParcelMappingQueue({ status: input.status === "sent" ? "sent" : "all", limit: input.limit, offset: input.offset })),
    purgeExpired: adminProcedure.input(z.object({ confirmation: z.literal("DELETE_PARCELS_OLDER_THAN_3_DAYS") })).mutation(() => purgeOldParcels()),
    sendTracking: adminProcedure.input(z.object({
      pageId: z.string().min(1),
      threadId: z.string().min(1),
      recipientId: z.string().min(1),
      text: z.string().trim().min(1).max(2000),
    })).mutation(async ({ input, ctx }) => {
      const result = await sendMetaMessage(input, requireServerChatConfig());
      await db.saveChatMessage({
        pageId: input.pageId,
        threadId: input.threadId,
        senderId: input.recipientId,
        senderType: "admin",
        direction: "outbound",
        text: input.text,
        adminUserId: ctx.user.id,
      });
      return result;
    }),
  }),

  vault: router({
    verifyAccessCode: publicProcedure.input(z.object({ code: z.string() })).mutation(({ input }) => ({ ok: Boolean(process.env.VAULT_ACCESS_CODE && input.code === process.env.VAULT_ACCESS_CODE) })),
    projects: adminProcedure.query(({ ctx }) => db.listVaultProjects(ownerId(ctx))),
    stats: adminProcedure.query(({ ctx }) => db.getVaultStats(ownerId(ctx))),
    files: adminProcedure.input(z.object({ projectId: z.number(), search: z.string().optional() })).query(({ ctx, input }) => db.listVaultFiles(ownerId(ctx), input.projectId, input.search)),
    file: adminProcedure.input(z.object({ fileId: z.number() })).query(({ ctx, input }) => db.getVaultFile(ownerId(ctx), input.fileId)),
    createProject: adminProcedure.input(z.object({ name: z.string(), description: z.string().optional(), category: z.string().optional() })).mutation(({ ctx, input }) => db.createVaultProject(ownerId(ctx), input)),
    createFile: adminProcedure.input(z.object({ projectId: z.number(), path: z.string(), title: z.string(), language: z.string(), kind, content: z.string() })).mutation(({ ctx, input }) => db.createVaultFile(ownerId(ctx), input)),
    updateFile: adminProcedure.input(z.object({ fileId: z.number(), projectId: z.number(), path: z.string(), title: z.string(), language: z.string(), kind, content: z.string(), isFavorite: z.boolean().optional() })).mutation(({ ctx, input: { fileId, ...input } }) => db.updateVaultFile(ownerId(ctx), fileId, input)),
  }),

  ai: router({ chat: publicProcedure.input(z.object({ messages: z.array(z.unknown()) })).mutation(() => ({ text: "AI endpoint is not configured" })) }),
  delivery: router({
    pending: publicProcedure.input(z.object({ roomKey: z.string().optional() }).optional()).query(async ({ input }) => {
      const filter = input?.roomKey ? `&room_key=eq.${encodeURIComponent(input.roomKey)}` : "";
      return supabaseGet<unknown[]>(`vw_trial_label_delivery_queue?select=*${filter}&order=created_at.asc&limit=100`);
    }),
    claim: publicProcedure.input(z.object({ roomKey: z.string(), worker: z.string().default("vercel") })).mutation(({ input }) => supabasePost<unknown>("rpc/claim_view_order", { p_order_id: Number(input.roomKey) })),
  }),
});

export type AppRouter = typeof appRouter;
