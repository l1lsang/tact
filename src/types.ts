export type Kind = "event" | "task";
export type Recurrence = "none" | "daily" | "weekly";

export interface Draft {
  kind: Kind;
  title: string;
  date: string | null;
  startTime: string | null;
  endTime: string | null;
  listId: number | null;
  reminderMinutes: number | null;
  recurrence: Recurrence;
}

export interface Item extends Draft {
  id: string;
  completed: boolean;
}

export interface List {
  id: number;
  name: string;
  color: string;
}

export interface Workspace {
  items: Item[];
  lists: List[];
}

export interface ParseResult {
  draft: Draft | null;
  message: string;
}

export interface Settings {
  apiKeyConfigured: boolean;
  shortcut: string | null;
  autostartEnabled: boolean;
}
