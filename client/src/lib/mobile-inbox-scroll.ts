export function shouldAutoScrollTimeline(roomOpen: boolean, stickToBottom: boolean): boolean {
  return roomOpen && stickToBottom;
}
