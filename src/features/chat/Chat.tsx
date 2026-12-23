import { useEffect, useRef, useState, type FormEvent } from "react";
import brandIcon from "../../assets/figma/brand-14.svg";
import messageCircleIcon from "../../assets/figma/message-circle-header.svg";
import type { Draft, Item, List } from "../../types";
import { api, errorMessage } from "../../lib/api";
import { useWorkspace } from "../../stores/workspace";
import { Button, ErrorText } from "../../components/ui";
import { DraftCard } from "../../components/DraftCard";
import { DraftEditor } from "../../components/DraftEditor";

interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  time: string;
}

function timestamp() {
  return new Date().toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function Chat({
  lists,
  onClose,
  onSaved,
  hidden,
}: {
  lists: List[];
  onClose: () => void;
  onSaved: (item: Item) => void;
  hidden: boolean;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftId, setDraftId] = useState("");
  const [clarification, setClarification] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const history = useRef<HTMLDivElement>(null);
  const previousDraft = useRef<Draft | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const save = useWorkspace((state) => state.save);

  useEffect(() => {
    if (history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [messages, draft, busy, error, hidden]);

  function append(role: Message["role"], text: string) {
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role, text, time: timestamp() },
    ]);
  }

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const text = input.trim();
    if (busy || !text) return;
    setBusy(true);
    setError(null);
    setInput("");
    append("user", text);
    const request = clarification
      ? `${clarification}\n사용자 답변: ${text}`.slice(-2000)
      : text;
    try {
      const result = await api.parse(request, previousDraft.current);
      append("assistant", result.message);
      if (result.draft) {
        setDraft(result.draft);
        previousDraft.current = result.draft;
        setDraftId(crypto.randomUUID());
        setClarification("");
      } else {
        setClarification(
          `${request}\n이전 질문: ${result.message}`.slice(-1400),
        );
        setDraft(null);
      }
    } catch (error) {
      setError(errorMessage(error));
      setInput(text);
    } finally {
      setBusy(false);
      inputRef.current?.focus();
    }
  }

  async function confirm() {
    if (!draft || busy) return;
    setBusy(true);
    setError(null);
    try {
      const item = await save({ ...draft, id: draftId, completed: false });
      append(
        "assistant",
        `${item.title} ${item.kind === "event" ? "일정이" : "할 일이"} 추가되었습니다.`,
      );
      setDraft(null);
      previousDraft.current = null;
      setClarification("");
      onSaved(item);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      className={`chat-panel ${hidden ? "hidden" : ""}`}
      aria-label="일정 채팅"
    >
      <header className="chat-header">
        <img className="figma-icon" src={messageCircleIcon} alt="" />
        <h2>일정 채팅</h2>
        <button
          className="icon-button"
          aria-label="채팅 닫기"
          onClick={onClose}
        >
          ×
        </button>
      </header>
      <div className="chat-history" ref={history}>
        {messages.length > 0 && (
          <p className="conversation-date">오늘, {messages[0].time}</p>
        )}
        {messages.length === 0 && (
          <div className="chat-empty">
            <p>어떤 일정을 추가할까요?</p>
            <button
              className="example-prompt"
              onClick={() => {
                setInput("내일 오후 2시부터 두 시간 미적분 공부 일정 넣어 줘.");
                inputRef.current?.focus();
              }}
            >
              내일 오후 2시부터 두 시간 미적분 공부
            </button>
          </div>
        )}
        {messages.map((message) =>
          message.role === "user" ? (
            <div className="user-bubble" key={message.id}>
              {message.text}
            </div>
          ) : (
            <article className="assistant-reply" key={message.id}>
              <div>
                <img className="figma-icon" src={brandIcon} alt="" />
                <strong>Tact</strong>
                <small>{message.time}</small>
              </div>
              <p>{message.text}</p>
            </article>
          ),
        )}
        {busy && !draft && (
          <p className="muted chat-processing">
            일정 정보를 확인하고 있습니다…
          </p>
        )}
        {draft && (
          <>
            <DraftCard
              draft={draft}
              lists={lists}
              onEdit={() => {
                if (!busy) setEditing(true);
              }}
            />
            <div className="draft-actions">
              <Button
                variant="primary"
                disabled={busy}
                onClick={() => void confirm()}
              >
                {busy
                  ? "처리 중…"
                  : `${draft.kind === "event" ? "일정" : "할 일"} 추가`}
              </Button>
              <Button disabled={busy} onClick={() => setEditing(true)}>
                수정하기
              </Button>
            </div>
            <p className="chat-hint">
              대화로 수정할 수도 있어.
              <br />
              예: 오후 3시로 바꿔 줘.
            </p>
          </>
        )}
        <ErrorText error={error} />
      </div>
      <form className="chat-composer" onSubmit={send}>
        <div className="composer-input">
          <textarea
            ref={inputRef}
            placeholder="일정이나 할 일을 입력하세요."
            aria-label="일정 채팅 메시지"
            value={input}
            maxLength={2000}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void send();
              }
            }}
          />
          <div>
            <span>Shift + Enter 줄바꿈</span>
            <Button
              variant="primary"
              type="submit"
              disabled={busy || !input.trim()}
            >
              전송
            </Button>
          </div>
        </div>
        <p>저장 전에는 캘린더에 반영되지 않습니다.</p>
      </form>
      {editing && draft && (
        <DraftEditor
          initial={draft}
          lists={lists}
          title="초안 수정"
          confirmLabel="적용"
          onClose={() => setEditing(false)}
          onCommit={(updated) => {
            setDraft(updated);
            previousDraft.current = updated;
            setEditing(false);
          }}
        />
      )}
    </aside>
  );
}
