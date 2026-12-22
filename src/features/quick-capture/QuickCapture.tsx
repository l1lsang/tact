import { useEffect, useRef, useState, type FormEvent } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, errorMessage } from "../../lib/api";
import { newDraft } from "../../lib/dates";
import { useWorkspace, useWorkspaceSync } from "../../stores/workspace";
import type { Draft } from "../../types";
import { Titlebar } from "../../components/Titlebar";
import { DraftCard } from "../../components/DraftCard";
import { DraftEditor } from "../../components/DraftEditor";
import { Button, ErrorText } from "../../components/ui";

export function QuickCapture() {
  useWorkspaceSync();
  const { lists, save } = useWorkspace();
  const [input, setInput] = useState("");
  const [parsedInput, setParsedInput] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftId, setDraftId] = useState("");
  const [message, setMessage] = useState("");
  const [clarification, setClarification] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const previousDraft = useRef<Draft | null>(null);

  function clear() {
    setInput("");
    setParsedInput("");
    setDraft(null);
    setMessage("");
    setClarification("");
    previousDraft.current = null;
    setError(null);
    setEditing(null);
  }
  function close() {
    if (!busy) {
      clear();
      void getCurrentWindow().hide();
    }
  }

  useEffect(() => {
    inputRef.current?.focus();
    const listener = listen("capture:focus", () => inputRef.current?.focus());
    return () => {
      void listener.then((unlisten) => unlisten());
    };
  }, []);

  async function parse() {
    if (busy || !input.trim()) return;
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      const text = input.trim();
      const request = clarification
        ? `${clarification}\n사용자 답변: ${text}`.slice(-2000)
        : text;
      const result = await api.parse(request, previousDraft.current);
      setMessage(result.message);
      setDraft(result.draft);
      setDraftId(crypto.randomUUID());
      setParsedInput(input);
      if (result.draft) {
        previousDraft.current = result.draft;
        setClarification("");
      } else {
        setClarification(
          `${request}\n이전 질문: ${result.message}`.slice(-1400),
        );
      }
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (busy || !draft) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await save({ ...draft, id: draftId, completed: false });
      await api.finishCapture(saved);
      clear();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (draft && input === parsedInput) void confirm();
    else void parse();
  }

  return (
    <main
      className="capture-window"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !editing) {
          event.preventDefault();
          close();
        }
      }}
    >
      <Titlebar capture onClose={close} />
      <form className="capture-content" onSubmit={submit}>
        <div className="capture-input">
          <input
            ref={inputRef}
            autoFocus
            value={input}
            aria-label="빠른 추가 입력"
            placeholder="내일 오후 2시부터 두 시간 미적분 공부"
            maxLength={2000}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && event.nativeEvent.isComposing)
                event.preventDefault();
            }}
          />
          <button
            type="button"
            className="capture-enter"
            aria-label="초안 생성"
            disabled={!input.trim() || busy}
            onClick={() => void parse()}
          >
            ↵
          </button>
        </div>
        {draft ? (
          <DraftCard
            draft={draft}
            lists={lists}
            compact
            onEdit={() => {
              if (!busy) setEditing(draft);
            }}
          />
        ) : (
          <div className="capture-empty">
            <p>
              {busy
                ? "일정 정보를 확인하고 있습니다…"
                : message || "일정이나 할 일을 자연어로 입력하세요."}
            </p>
            <button
              type="button"
              className="text-button accent"
              onClick={() => {
                if (!busy) setEditing(newDraft("event"));
              }}
            >
              직접 추가
            </button>
          </div>
        )}
        <ErrorText error={error} />
        <div className="capture-controls">
          <span>Esc 취소</span>
          <span>
            Enter {draft && input === parsedInput ? "저장" : "초안 생성"}
          </span>
          <span className="flex-spacer" />
          <Button
            variant="primary"
            type="submit"
            disabled={busy || (!draft && !input.trim())}
          >
            {busy
              ? "처리 중…"
              : draft && input === parsedInput
                ? `${draft.kind === "event" ? "일정" : "할 일"} 추가`
                : "초안 생성"}
          </Button>
        </div>
      </form>
      {editing && (
        <DraftEditor
          initial={editing}
          lists={lists}
          title="초안 수정"
          confirmLabel="적용"
          onClose={() => setEditing(null)}
          onCommit={(updated) => {
            setDraft(updated);
            previousDraft.current = updated;
            setClarification("");
            setDraftId(crypto.randomUUID());
            setParsedInput(input);
            setEditing(null);
          }}
        />
      )}
    </main>
  );
}
