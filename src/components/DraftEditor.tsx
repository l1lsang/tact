import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import type { Draft, Kind, List } from "../types";
import { dateKey, newDraft } from "../lib/dates";
import { errorMessage } from "../lib/api";
import { Button, ErrorText, Modal } from "./ui";

interface Props {
  initial: Draft;
  lists: List[];
  title: string;
  confirmLabel?: string;
  onCommit: (draft: Draft) => Promise<void> | void;
  onClose: () => void;
  onDelete?: () => Promise<void>;
}

export function DraftEditor({
  initial,
  lists,
  title,
  confirmLabel = "저장",
  onCommit,
  onClose,
  onDelete,
}: Props) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const patch = (changes: Partial<Draft>) =>
    setDraft((current) => ({ ...current, ...changes }));

  function switchKind(kind: Kind) {
    if (kind === draft.kind) return;
    const defaults = newDraft(
      kind,
      draft.date ?? dateKey(),
      "09:00",
      draft.listId,
    );
    setDraft({
      ...defaults,
      title: draft.title,
      date: kind === "task" ? draft.date : defaults.date,
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (!draft.title.trim()) throw new Error("이름을 입력해 주세요.");
      if (
        draft.kind === "event" &&
        (!draft.date ||
          (draft.startTime &&
            (!draft.endTime || draft.endTime <= draft.startTime)))
      ) {
        throw new Error("날짜와 종료 시간을 확인해 주세요.");
      }
      await onCommit({ ...draft, title: draft.title.trim() });
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!onDelete || busy) return;
    if (!deleting) {
      setDeleting(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onDelete();
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Modal
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
      className="editor-modal"
    >
      <form
        onSubmit={submit}
        className="editor-form"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            if (!busy) onClose();
          }
        }}
      >
        <div className="segmented-control" role="group" aria-label="항목 종류">
          <button
            type="button"
            className={draft.kind === "event" ? "selected" : ""}
            onClick={() => switchKind("event")}
          >
            일정
          </button>
          <button
            type="button"
            className={draft.kind === "task" ? "selected" : ""}
            onClick={() => switchKind("task")}
          >
            할 일
          </button>
        </div>
        <label>
          이름
          <input
            autoFocus
            required
            maxLength={200}
            placeholder={draft.kind === "event" ? "일정 이름" : "할 일 이름"}
            value={draft.title}
            onChange={(event) => patch({ title: event.target.value })}
          />
        </label>
        <label>
          {draft.kind === "event" ? "날짜" : "기한"}
          <input
            type="date"
            required={draft.kind === "event"}
            value={draft.date ?? ""}
            onChange={(event) =>
              patch(
                event.target.value
                  ? { date: event.target.value }
                  : {
                      date: null,
                      startTime: null,
                      endTime: null,
                      reminderMinutes: null,
                    },
              )
            }
          />
        </label>
        {draft.kind === "event" ? (
          <>
            <label className="check-label">
              <input
                type="checkbox"
                checked={draft.startTime === null}
                onChange={(event) =>
                  patch(
                    event.target.checked
                      ? {
                          startTime: null,
                          endTime: null,
                          reminderMinutes: null,
                        }
                      : {
                          startTime: "09:00",
                          endTime: "10:00",
                          reminderMinutes: 0,
                        },
                  )
                }
              />
              종일
            </label>
            {draft.startTime !== null && (
              <div className="two-fields">
                <label>
                  시작
                  <input
                    required
                    type="time"
                    value={draft.startTime}
                    onChange={(event) =>
                      patch({ startTime: event.target.value })
                    }
                  />
                </label>
                <label>
                  종료
                  <input
                    required
                    type="time"
                    value={draft.endTime ?? ""}
                    onChange={(event) => patch({ endTime: event.target.value })}
                  />
                </label>
              </div>
            )}
          </>
        ) : (
          <label>
            시간 (선택)
            <input
              type="time"
              disabled={!draft.date}
              value={draft.startTime ?? ""}
              onChange={(event) =>
                patch({
                  startTime: event.target.value || null,
                  reminderMinutes: event.target.value
                    ? draft.startTime
                      ? draft.reminderMinutes
                      : 0
                    : null,
                })
              }
            />
          </label>
        )}
        <label>
          목록
          <select
            aria-label="목록"
            value={draft.listId ?? ""}
            onChange={(event) =>
              patch({
                listId: event.target.value ? Number(event.target.value) : null,
              })
            }
          >
            <option value="">목록 없음</option>
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </label>
        {draft.kind === "event" && (
          <label>
            반복
            <select
              aria-label="반복"
              value={draft.recurrence}
              onChange={(event) =>
                patch({ recurrence: event.target.value as Draft["recurrence"] })
              }
            >
              <option value="none">반복 안 함</option>
              <option value="daily">매일</option>
              <option value="weekly">매주</option>
            </select>
          </label>
        )}
        {draft.date && draft.startTime && (
          <label>
            리마인더
            <select
              aria-label="리마인더"
              value={draft.reminderMinutes ?? ""}
              onChange={(event) =>
                patch({
                  reminderMinutes:
                    event.target.value === ""
                      ? null
                      : Number(event.target.value),
                })
              }
            >
              <option value="">알림 없음</option>
              {Array.from(
                new Set([
                  0,
                  5,
                  10,
                  15,
                  30,
                  60,
                  1440,
                  ...(draft.reminderMinutes === null
                    ? []
                    : [draft.reminderMinutes]),
                ]),
              )
                .sort((a, b) => a - b)
                .map((value) => (
                  <option key={value} value={value}>
                    {value === 0
                      ? draft.kind === "event"
                        ? "시작 시간"
                        : "기한 시간"
                      : value === 1440
                        ? "1일 전"
                        : `${value}분 전`}
                  </option>
                ))}
            </select>
          </label>
        )}
        <ErrorText error={error} />
        <footer className="modal-actions">
          {onDelete && (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => void remove()}
            >
              <Trash2 size={14} />
              {deleting ? "삭제 확인" : "삭제"}
              {draft.recurrence !== "none" && " (반복 전체)"}
            </Button>
          )}
          <span className="flex-spacer" />
          <Button disabled={busy} onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? "저장 중…" : confirmLabel}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
