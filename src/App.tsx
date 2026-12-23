import { useCallback, useEffect, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { X } from "lucide-react";
import { useWorkspace, useWorkspaceSync } from "./stores/workspace";
import { api, errorMessage } from "./lib/api";
import { fromDateKey, useToday } from "./lib/dates";
import type { Draft, Item, Settings } from "./types";
import { Titlebar } from "./components/Titlebar";
import { Sidebar, type Page } from "./components/Sidebar";
import { DraftEditor } from "./components/DraftEditor";
import { SettingsDialog } from "./components/SettingsDialog";
import { SearchDialog } from "./components/SearchDialog";
import { ListDialog } from "./components/ListDialog";
import { ErrorText } from "./components/ui";
import { Today } from "./features/workspace/Today";
import { Calendar } from "./features/calendar/Calendar";
import { Chat } from "./features/chat/Chat";
import { QuickCapture } from "./features/quick-capture/QuickCapture";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-kr";
import "./App.css";

interface EditorState {
  draft: Draft;
  id: string;
  completed: boolean;
  existing: boolean;
}

function MainApp() {
  useWorkspaceSync();
  const {
    items,
    lists,
    loading,
    error,
    load,
    save,
    remove,
    complete,
    pendingCompletions,
  } = useWorkspace();
  const [page, setPage] = useState<Page>("today");
  const [date, setDate] = useState(new Date());
  const [focusTime, setFocusTime] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(true);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [dialog, setDialog] = useState<"search" | "settings" | "list" | null>(
    null,
  );
  const [settings, setSettings] = useState<Settings | null>(null);
  const [toast, setToast] = useState<Item | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const today = useToday();

  const openSaved = useCallback((item: Item) => {
    setToast(item);
    if (item.kind === "event" && item.date) {
      setDate(fromDateKey(item.date));
      setFocusTime(item.startTime);
      setPage("calendar");
      setChatOpen(false);
    } else {
      setPage(item.date ? "tasks" : "inbox");
      setChatOpen(false);
    }
  }, []);

  useEffect(() => {
    api
      .settings()
      .then(setSettings)
      .catch(() => {});
    const listener = listen<Item>("capture:saved", (event) => {
      void load();
      openSaved(event.payload);
    }).catch(() => () => {});
    return () => {
      void listener.then((unlisten) => unlisten());
    };
  }, [load, openSaved]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const capture = useCallback(async () => {
    setActionError(null);
    try {
      await api.showCapture();
    } catch (error) {
      setActionError(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (event.ctrlKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (!editor) setDialog("search");
      }
      if (event.key === "Escape" && dialog) setDialog(null);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [dialog, editor]);

  function navigate(next: Page) {
    setPage(next);
    setChatOpen(next === "today");
    if (next === "calendar") {
      setDate(new Date());
      setFocusTime(null);
    }
  }

  function add(draft: Draft) {
    setEditor({
      draft,
      id: crypto.randomUUID(),
      completed: false,
      existing: false,
    });
  }
  function edit(item: Item) {
    setDialog(null);
    setEditor({
      draft: item,
      id: item.id,
      completed: item.completed,
      existing: true,
    });
  }

  async function toggleTask(item: Item, completed: boolean) {
    setActionError(null);
    try {
      await complete(item.id, completed);
    } catch (error) {
      setActionError(errorMessage(error));
    }
  }

  async function saveEditor(draft: Draft) {
    if (!editor) return;
    const item = await save({
      ...draft,
      id: editor.id,
      completed: editor.completed,
    });
    setEditor(null);
    if (!editor.existing) {
      setToast(item);
      if (item.kind === "event" && item.date && page === "calendar") {
        setDate(fromDateKey(item.date));
        setFocusTime(item.startTime);
      }
    }
  }

  return (
    <main className="app-window">
      <Titlebar />
      <div className="app-body">
        <Sidebar
          page={page}
          lists={lists}
          todayCount={
            items.filter(
              (item) =>
                item.kind === "task" &&
                (item.date === today ||
                  (!!item.date && item.date < today && !item.completed)),
            ).length
          }
          inboxCount={
            items.filter(
              (item) => item.kind === "task" && !item.date && !item.completed,
            ).length
          }
          shortcut={settings?.shortcut ?? null}
          chatOpen={chatOpen}
          onNavigate={navigate}
          onSearch={() => setDialog("search")}
          onCapture={() => void capture()}
          onChat={() => setChatOpen((open) => !open)}
          onSettings={() => setDialog("settings")}
          onAddList={() => setDialog("list")}
        />
        <div className="main-workspace">
          {loading && (
            <p className="workspace-message" role="status">
              로컬 데이터를 불러오는 중…
            </p>
          )}
          {error && (
            <div className="workspace-message">
              <ErrorText error={error} />
              <button
                className="text-button accent"
                onClick={() => void load()}
              >
                다시 시도
              </button>
            </div>
          )}
          {actionError && (
            <div className="workspace-message">
              <ErrorText error={actionError} />
              <button
                className="icon-button"
                aria-label="오류 닫기"
                onClick={() => setActionError(null)}
              >
                <X size={14} />
              </button>
            </div>
          )}
          {page === "calendar" ? (
            <Calendar
              selected={date}
              focusTime={focusTime}
              items={items}
              lists={lists}
              onDate={(next) => {
                setDate(next);
                setFocusTime(null);
              }}
              onAdd={add}
              onEdit={edit}
              onChat={() => setChatOpen((open) => !open)}
            />
          ) : (
            <Today
              key={page}
              page={page}
              items={items}
              lists={lists}
              onAdd={add}
              onEdit={edit}
              onComplete={(item, completed) => void toggleTask(item, completed)}
              saved={
                !loading &&
                !error &&
                Object.keys(pendingCompletions).length === 0
              }
              pendingCompletions={pendingCompletions}
            />
          )}
        </div>
        <Chat
          lists={lists}
          onClose={() => setChatOpen(false)}
          onSaved={openSaved}
          hidden={!chatOpen}
        />
      </div>
      {editor && (
        <DraftEditor
          initial={editor.draft}
          lists={lists}
          title={
            editor.existing
              ? `${editor.draft.kind === "event" ? "일정" : "할 일"} 수정${editor.draft.recurrence !== "none" ? " · 반복 전체" : ""}`
              : `새 ${editor.draft.kind === "event" ? "일정" : "할 일"}`
          }
          onClose={() => setEditor(null)}
          onCommit={saveEditor}
          onDelete={
            editor.existing
              ? async () => {
                  await remove(editor.id);
                  setEditor(null);
                }
              : undefined
          }
        />
      )}
      {dialog === "settings" && (
        <SettingsDialog
          onClose={() => setDialog(null)}
          onChange={setSettings}
        />
      )}
      {dialog === "search" && (
        <SearchDialog
          items={items}
          lists={lists}
          onSelect={edit}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "list" && (
        <ListDialog
          onClose={() => setDialog(null)}
          onSaved={(list) => {
            setDialog(null);
            navigate(`list:${list.id}`);
          }}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <span className="toast-check" aria-hidden="true">✓</span>
          <div>
            <strong>
              {toast.title} {toast.kind === "event" ? "일정이" : "할 일이"}{" "}
              추가되었습니다.
            </strong>
            <small>
              {toast.date
                ? fromDateKey(toast.date).toLocaleDateString("ko-KR", {
                    month: "long",
                    day: "numeric",
                  })
                : "인박스"}
              {toast.startTime &&
                ` · ${toast.startTime}${toast.endTime ? `–${toast.endTime}` : ""}`}
            </small>
          </div>
          <button
            className="icon-button"
            aria-label="알림 닫기"
            onClick={() => setToast(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </main>
  );
}

export default function App() {
  return isTauri() && getCurrentWindow().label === "capture" ? (
    <QuickCapture />
  ) : (
    <MainApp />
  );
}
