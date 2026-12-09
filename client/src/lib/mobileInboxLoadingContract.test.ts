import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatChatMessageTime } from "./chat-time";

const mobileInbox = readFileSync(resolve(process.cwd(), "client/src/pages/MobileInbox.tsx"), "utf8");

describe("Mobile Inbox progressive room loading", () => {
  it("shows the first 20 rooms before expanding the list", () => {
    expect(mobileInbox).toContain('threadsPage.useQuery({ surface: "mobile", limit: 20 }');
    expect(mobileInbox).toContain("const [visibleThreadCount, setVisibleThreadCount] = useState(20);");
  });

  it("formats stored display timestamps instead of rendering raw ISO values", () => {
    expect(mobileInbox).toContain("<time>{timeLabel(thread.message_time_display || thread.latestAt)}</time>");
  });

  it("shows only the time today and a Thai date when the message is from another day", () => {
    expect(formatChatMessageTime("2026-12-09T22:52:27.057Z", new Date("2026-12-09T23:00:00.000Z"))).toBe("05:52");
    expect(formatChatMessageTime("2026-12-08T23:00:00.000Z", new Date("2026-12-09T23:00:00.000Z"))).toBe("09/12/2569 06:00:00");
  });

  it("starts expanding the initial 20-room result without a five-second pause", () => {
    const start = mobileInbox.indexOf("const runProgressive = async () => {");
    const end = mobileInbox.indexOf("void runProgressive();", start);
    const progressive = mobileInbox.slice(start, end);

    expect(progressive).toContain('await fetchChatHubStage(100, "initial expansion");');
    expect(progressive.indexOf('await fetchChatHubStage(100, "initial expansion");')).toBeLessThan(progressive.indexOf("await wait(5_000);"));
  });

  it("keeps already-loaded order filters available while more rooms sync", () => {
    const start = mobileInbox.indexOf("const fetchChatHubStage = async");
    const end = mobileInbox.indexOf("useEffect(() => {", start);
    const stage = mobileInbox.slice(start, end);

    expect(stage).not.toContain("setOrderCountReady(false)");
    expect(stage).toContain("setOrderCountReady(true)");
  });
});
