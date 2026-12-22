import type { Draft, List } from "../types";
import { formatDate } from "../lib/dates";
import { Category } from "./ui";

export function DraftCard({
  draft,
  lists,
  onEdit,
  compact = false,
}: {
  draft: Draft;
  lists: List[];
  onEdit: () => void;
  compact?: boolean;
}) {
  const list = lists.find((list) => list.id === draft.listId);
  return (
    <article className={`draft-card ${compact ? "draft-card-compact" : ""}`}>
      <div className="draft-header">
        <span>
          <i className="dot" />새 {draft.kind === "event" ? "일정" : "할 일"}
        </span>
        <button type="button" className="text-button muted" onClick={onEdit}>
          수정
        </button>
      </div>
      <h3>{draft.title}</h3>
      <dl className="draft-details">
        <dt>{draft.kind === "event" ? "날짜" : "기한"}</dt>
        <dd>{draft.date ? formatDate(draft.date) : "미정"}</dd>
        <dt>시간</dt>
        <dd>
          {draft.startTime
            ? `${draft.startTime}${draft.endTime ? ` – ${draft.endTime}` : ""}`
            : draft.kind === "event"
              ? "종일"
              : "미정"}
        </dd>
        <dt>목록</dt>
        <dd>
          {compact ? (
            (list?.name ?? "목록 없음")
          ) : (
            <Category list={list} fallback="목록 없음" />
          )}
        </dd>
        {draft.recurrence !== "none" && (
          <>
            <dt>반복</dt>
            <dd>{draft.recurrence === "daily" ? "매일" : "매주"}</dd>
          </>
        )}
        {draft.reminderMinutes !== null && (
          <>
            <dt>알림</dt>
            <dd>
              {draft.reminderMinutes === 0
                ? "시작 시간"
                : `${draft.reminderMinutes}분 전`}
            </dd>
          </>
        )}
      </dl>
    </article>
  );
}
