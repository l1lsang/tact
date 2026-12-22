import { invoke } from "@tauri-apps/api/core";
import type {
  Draft,
  Item,
  List,
  ParseResult,
  Settings,
  Workspace,
} from "../types";

export const api = {
  workspace: () => invoke<Workspace>("get_workspace"),
  save: (item: Item) => invoke<Item>("save_item", { item }),
  remove: (id: string) => invoke<void>("delete_item", { id }),
  complete: (id: string, completed: boolean) =>
    invoke<void>("complete_task", { id, completed }),
  addList: (name: string, color: string) =>
    invoke<List>("add_list", { name, color }),
  parse: (message: string, previous: Draft | null) =>
    invoke<ParseResult>("parse_request", { message, previous }),
  settings: () => invoke<Settings>("get_settings"),
  setKey: (key: string) => invoke<void>("set_api_key", { key }),
  removeKey: () => invoke<void>("remove_api_key"),
  setAutostart: (enabled: boolean) =>
    invoke<boolean>("set_autostart", { enabled }),
  testNotification: () => invoke<void>("test_notification"),
  showCapture: () => invoke<void>("show_capture"),
  finishCapture: (item: Item) => invoke<void>("finish_capture", { item }),
};

export function errorMessage(error: unknown): string {
  return typeof error === "string"
    ? error
    : error instanceof Error
      ? error.message
      : "작업을 완료할 수 없습니다.";
}
