import dotenv from "dotenv";

// Vercel injects secrets into process.env directly. For local/v0 runs, load
// the conventional files first; dotenv never overwrites an existing env var.
dotenv.config({ path: ".env.development.local" });
dotenv.config({ path: ".env.local" });
dotenv.config();
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerStorageProxy } from "./storageProxy";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { extractMetaMessages, verifyMetaSignature } from "../meta";
import { createAuditLog, saveChatMessage } from "../db";
import { saveLineInboundMessage } from "../line";
import { PRESENTATION_MODE } from "../../shared/presentation";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb", verify: (req, _res, buffer) => { (req as express.Request & { rawBody?: string }).rawBody = buffer.toString("utf8"); } }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/app-version", (_req, res) => {
    const version = process.env.RENDER_GIT_COMMIT?.trim()
      || process.env.VERCEL_GIT_COMMIT_SHA?.trim()
      || process.env.SOURCE_VERSION?.trim()
      || process.env.GIT_COMMIT?.trim()
      || process.env.npm_package_version?.trim()
      || "dev";
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    return res.status(200).json({ version });
  });
  registerStorageProxy(app);
  // BB_STORE does not use Manus OAuth. Keep its callback out of this process
  // so a missing OAUTH_SERVER_URL cannot create production auth noise.
  if (!PRESENTATION_MODE) {
    const { registerOAuthRoutes } = await import("./oauth");
    registerOAuthRoutes(app);
  }
  app.get("/api/meta/webhook", (req, res) => {
    const mode = String(req.query["hub.mode"] ?? "");
    const token = String(req.query["hub.verify_token"] ?? "");
    const challenge = String(req.query["hub.challenge"] ?? "");
    if (mode === "subscribe" && token && token === process.env.META_WEBHOOK_VERIFY_TOKEN) return res.status(200).send(challenge);
    return res.sendStatus(403);
  });
  app.post("/api/meta/webhook", async (req, res) => {
    const signature = req.header("x-hub-signature-256");
    const rawBody = (req as express.Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body);
    if (!verifyMetaSignature(rawBody, signature)) return res.sendStatus(403);
    try {
      const events = extractMetaMessages(req.body);
      for (const event of events) {
        await saveChatMessage({ ...event, senderType: "customer", direction: "inbound" });
        await createAuditLog({ action: "message_received", entityType: "chat_message", entityId: event.providerMessageId, pageId: event.pageId, threadId: event.threadId, metadata: { provider: "meta", hasText: Boolean(event.text), attachmentCount: event.attachments?.length ?? 0 } });
      }
      return res.status(200).send("EVENT_RECEIVED");
    } catch (error) {
      console.error("[Meta Webhook] ingestion failed:", error instanceof Error ? error.message : "unknown error");
      return res.sendStatus(500);
    }
  });
  app.post(["/api/line/ingest", "/api/line/messages"], async (req, res) => {
    const configuredToken = process.env.LINE_INGEST_TOKEN?.trim();
    if (configuredToken && req.header("x-line-ingest-token") !== configuredToken) return res.sendStatus(403);
    try {
      const input = req.body && typeof req.body === "object" && "json" in req.body ? (req.body as { json?: unknown }).json : req.body;
      const items = Array.isArray(input) ? input : [input];
      const saved = [];
      for (const item of items) {
        if (!item || typeof item !== "object") continue;
        saved.push(...await saveLineInboundMessage(item as Record<string, unknown>));
      }
      return res.status(200).json({ ok: true, saved: saved.length });
    } catch (error) {
      console.error("[LINE ingest] save failed:", error instanceof Error ? error.message : "unknown error");
      return res.status(400).json({ ok: false, error: error instanceof Error ? error.message : "LINE ingest failed" });
    }
  });
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(console.error);
