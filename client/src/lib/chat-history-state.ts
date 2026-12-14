export type ChatHistoryViewState = "loading" | "error" | "messages" | "empty";

export function getChatHistoryViewState(input: {
  isLoading: boolean;
  isError: boolean;
  hasMessages: boolean;
}): ChatHistoryViewState {
  // Keep already-loaded history visible during a failed background refresh.
  if (input.hasMessages) return "messages";
  if (input.isLoading) return "loading";
  if (input.isError) return "error";
  return "empty";
}
