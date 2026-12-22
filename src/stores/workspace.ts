import { create } from "zustand";
import { listen } from "@tauri-apps/api/event";
import { useEffect } from "react";
import type { Item, Workspace } from "../types";
import { api, errorMessage } from "../lib/api";

interface WorkspaceState extends Workspace {
  loading: boolean;
  error: string | null;
  pendingCompletions: Record<string, boolean>;
  load: () => Promise<void>;
  save: (item: Item) => Promise<Item>;
  remove: (id: string) => Promise<void>;
  complete: (id: string, completed: boolean) => Promise<void>;
}

let loadVersion = 0;

export const useWorkspace = create<WorkspaceState>((set, get) => ({
  items: [],
  lists: [],
  loading: true,
  error: null,
  pendingCompletions: {},
  async load() {
    const version = ++loadVersion;
    try {
      const workspace = await api.workspace();
      if (version === loadVersion) {
        const pending = get().pendingCompletions;
        const items = workspace.items.map((item) =>
          pending[item.id] === undefined
            ? item
            : { ...item, completed: pending[item.id] },
        );
        set({ ...workspace, items, loading: false, error: null });
      }
    } catch (error) {
      if (version === loadVersion)
        set({ loading: false, error: errorMessage(error) });
    }
  },
  async save(item) {
    const saved = await api.save(item);
    await get().load();
    return saved;
  },
  async remove(id) {
    await api.remove(id);
    await get().load();
  },
  async complete(id, completed) {
    if (get().pendingCompletions[id] !== undefined) return;
    const previous = get().items.find((item) => item.id === id);
    if (!previous) return;
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id ? { ...item, completed } : item,
      ),
      pendingCompletions: { ...state.pendingCompletions, [id]: completed },
    }));
    try {
      await api.complete(id, completed);
    } catch (error) {
      set((state) => ({
        items: state.items.map((item) =>
          item.id === id ? { ...item, completed: previous.completed } : item,
        ),
      }));
      throw error;
    } finally {
      const pendingCompletions = { ...get().pendingCompletions };
      delete pendingCompletions[id];
      set({ pendingCompletions });
      await get().load();
    }
  },
}));

export function useWorkspaceSync() {
  const load = useWorkspace((state) => state.load);
  useEffect(() => {
    void load();
    const listener = listen("workspace:changed", () => void load()).catch(
      () => () => {},
    );
    return () => {
      void listener.then((unlisten) => unlisten());
    };
  }, [load]);
}
