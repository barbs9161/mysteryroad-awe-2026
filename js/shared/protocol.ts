export type ClientMessage =
  { type: "toggle-bookmark"; evidenceId: string } | { type: "request-state" };

export type ServerMessage =
  | { type: "welcome"; name: string }
  | { type: "workspace-state"; bookmarks: string[] }
  | { type: "bookmarks-updated"; bookmarks: string[] }
  | { type: "presence-updated"; names: string[] };
