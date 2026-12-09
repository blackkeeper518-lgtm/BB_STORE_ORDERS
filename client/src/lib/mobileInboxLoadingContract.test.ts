import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const mobileInbox = readFileSync(resolve(process.cwd(), "client/src/pages/MobileInbox.tsx"), "utf8");

describe("Mobile Inbox progressive room loading", () => {
  it("shows the first 20 rooms before expanding the list", () => {
    expect(mobileInbox).toContain('threadsPage.useQuery({ surface: "mobile", limit: 20 }');
    expect(mobileInbox).toContain("const [visibleThreadCount, setVisibleThreadCount] = useState(20);");
  });

  it("uses the dynamic display time supplied by n8n without formatting it again", () => {
    expect(mobileInbox).toContain("<time>{thread.message_time_display || timeLabel(thread.latestAt)}</time>");
  });

  it("clears stale search and tab filters when returning from a room", () => {
    const popStateStart = mobileInbox.indexOf("const handlePopState = () => {");
    const popStateEnd = mobileInbox.indexOf("window.addEventListener(\"popstate\"", popStateStart);
    const popStateHandler = mobileInbox.slice(popStateStart, popStateEnd);
    const returnStart = mobileInbox.indexOf("const returnToInbox = () => {");
    const returnEnd = mobileInbox.indexOf("const openDrawer =", returnStart);
    const returnHandler = mobileInbox.slice(returnStart, returnEnd);

    for (const handler of [popStateHandler, returnHandler]) {
      expect(handler).toContain('setSearch("")');
      expect(handler).toContain("setSearchOpen(false)");
      expect(handler).toContain('setFilter("all")');
    }
  });

  it("starts expanding the initial 20-room result without a five-second pause", () => {
    const start = mobileInbox.indexOf("const runProgressive = async () => {");
    const end = mobileInbox.indexOf("void runProgressive();", start);
    const progressive = mobileInbox.slice(start, end);

    expect(progressive).toContain('await fetchChatHubStage(100, "initial expansion");');
    expect(progressive.indexOf('await fetchChatHubStage(100, "initial expansion");')).toBeLessThan(progressive.indexOf("await wait(5_000);"));
  });

  it("refreshes the latest room list when the notification poll finds new messages", () => {
    expect(mobileInbox).toContain("if (result.changed.length > 0) void notificationRoomRefreshRef.current();");
    expect(mobileInbox).toContain('return fetchChatHubStage(100, "new message notification");');
    expect(mobileInbox).toContain("pendingNotificationRoomRefreshRef.current = true;");
  });

  it("keeps already-loaded order filters available while more rooms sync", () => {
    const start = mobileInbox.indexOf("const fetchChatHubStage = async");
    const end = mobileInbox.indexOf("useEffect(() => {", start);
    const stage = mobileInbox.slice(start, end);

    expect(stage).not.toContain("setOrderCountReady(false)");
    expect(stage).toContain("setOrderCountReady(true)");
  });
});
