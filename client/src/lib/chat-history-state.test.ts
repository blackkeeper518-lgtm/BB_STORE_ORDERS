import { describe, expect, it } from "vitest";
import { getChatHistoryViewState } from "./chat-history-state";

describe("getChatHistoryViewState", () => {
  it("does not label an initial request as an empty room", () => {
    expect(getChatHistoryViewState({ isLoading: true, isError: false, hasMessages: false })).toBe("loading");
  });

  it("does not label a failed history query as an empty room", () => {
    expect(getChatHistoryViewState({ isLoading: false, isError: true, hasMessages: false })).toBe("error");
  });

  it("labels only a successful empty response as an empty room", () => {
    expect(getChatHistoryViewState({ isLoading: false, isError: false, hasMessages: false })).toBe("empty");
  });

  it("keeps existing messages visible if a refresh fails", () => {
    expect(getChatHistoryViewState({ isLoading: false, isError: true, hasMessages: true })).toBe("messages");
  });
});
