import { useRef, useState } from "react";
import { Repeat2 } from "lucide-react";
import type { Draft, Item, List, Kind } from "../../types";
import {
  deadline,
  durationLabel,
  formatDate,
  newDraft,
  occursOn,
  useToday,
} from "../../lib/dates";
import { Button, Category } from "../../components/ui";
import type { Page } from "../../components/Sidebar";

interface Props {
  page: Page;
  items: Item[];
  lists: List[];
  onAdd: (draft: Draft) => void;
  onEdit: (item: Item) => void;
  onComplete: (item: Item, completed: boolean) => void;
  saved: boolean;
  pendingCompletions: Record<string, boolean>;
}

export function Today({
  page,
  items,
  lists,
  onAdd,
  onEdit,
  onComplete,
  saved,
  pendingCompletions,
}: Props) {
  const [filter, setFilter] = useState<"all" | Kind>("all");
  const today = useToday();
  const workspaceRef = useRef<HTMLElement>(null);
  const listId = page.startsWith("list:") ? Number(page.slice(5)) : null;
  const list = lists.find((list) => list.id === listId);
  const taskOnly = page === "inbox" || page === "tasks";
  const title =
    page === "today"
      ? "오늘"
      : page === "inbox"
        ? "인박스"
        : page === "tasks"
          ? "모든 할 일"
          : (list?.name ?? "목록");
  const matching =
    listId === null ? items : items.filter((item) => item.listId === listId);
  const events = matching
    .filter(
      (item) =>
        item.kind === "event" && (page !== "today" || occursOn(item, today)),
    )
    .sort(
      (a, b) =>
        (page === "today" ? "" : (a.date ?? "")).localeCompare(
          page === "today" ? "" : (b.date ?? ""),
        ) || (a.startTime ?? "").localeCompare(b.startTime ?? ""),
    );
  const tasks = matching
    .filter(
      (item) =>
        item.kind === "task" &&
        (page === "inbox"
          ? !item.date
          : page !== "today" ||
            item.date === today ||
            (!!item.date && item.date < today && !item.completed)),
    )
    .sort(
      (a, b) =>
        Number(a.completed) - Number(b.completed) ||
        (a.date ?? "").localeCompare(b.date ?? "") ||
        (a.startTime ?? "").localeCompare(b.startTime ?? ""),
    );
  const add = (kind: Kind) =>
    onAdd(
      newDraft(
        kind,
        page === "inbox" && kind === "task" ? null : today,
        "09:00",
        listId,
      ),
    );
  const showEvents = !taskOnly && filter !== "task";
  const showTasks = taskOnly || filter !== "event";

  return (
    <section className="today-workspace" ref={workspaceRef}>
      <header className="page-heading">
        <div>
          <h1>{title}</h1>
          <p>
            {page === "today"
              ? formatDate(today, true)
              : page === "inbox"
                ? "기한이 없는 할 일"
                : page === "tasks"
                  ? `${tasks.filter((item) => !item.completed).length}개 남음`
                  : `${matching.length}개 항목`}
          </p>
        </div>
        <Button onClick={() => add(taskOnly ? "task" : "event")}>
          + 새 {taskOnly ? "할 일" : "일정"}
        </Button>
      </header>
      {!taskOnly && (
        <div className="today-toolbar">
          <div role="group" aria-label="항목 필터" className="filter-tabs">
            {(
              [
                ["all", "전체"],
                ["event", "일정"],
                ["task", "할 일"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                className={filter === id ? "active" : ""}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
          {page === "today" && (
            <button
              className="muted today-date-label text-button"
              onClick={() => {
                setFilter("all");
                workspaceRef.current?.scrollTo({ top: 0 });
              }}
            >
              오늘로 이동
            </button>
          )}
        </div>
      )}
      {showEvents && (
        <section className="schedule-section">
          <div className="section-heading">
            <h2>일정</h2>
            <span>{events.length}개</span>
          </div>
          {events.length === 0 && (
            <p className="empty-row">등록된 일정이 없습니다.</p>
          )}
          {events.map((item) => {
            const list = lists.find((list) => list.id === item.listId);
            return (
              <button
                className="schedule-row"
                key={item.id}
                onClick={() => onEdit(item)}
              >
                <span className="schedule-time">
                  {page !== "today" && item.date && (
                    <small>{formatDate(item.date)}</small>
                  )}
                  {item.startTime
                    ? `${item.startTime} – ${item.endTime}`
                    : "종일"}
                </span>
                <i
                  className="event-stripe"
                  style={{ background: list?.color ?? "#4052b5" }}
                />
                <span className="schedule-summary">
                  <span>
                    {item.title}{" "}
                    {item.recurrence !== "none" && (
                      <Repeat2 size={12} className="repeat-icon" />
                    )}
                  </span>
                  <small>{durationLabel(item)}</small>
                </span>
                <Category list={list} />
              </button>
            );
          })}
          <button className="add-row" onClick={() => add("event")}>
            +&nbsp; 일정 추가
          </button>
        </section>
      )}
      {showTasks && (
        <section className="task-section">
          <div className="section-heading">
            <h2>할 일</h2>
            <span>
              {tasks.filter((item) => item.completed).length} / {tasks.length}{" "}
              완료
            </span>
          </div>
          <div className="task-grid task-columns">
            <span>이름</span>
            <span>기한</span>
            <span>목록</span>
            <span>상태</span>
          </div>
          {tasks.length === 0 && (
            <p className="empty-row">등록된 할 일이 없습니다.</p>
          )}
          {tasks.map((item) => (
            <div
              className={`task-grid task-row ${item.completed ? "completed" : ""}`}
              key={item.id}
            >
              <div className="task-name">
                <input
                  type="checkbox"
                  aria-label={`${item.title} 완료`}
                  checked={item.completed}
                  disabled={pendingCompletions[item.id] !== undefined}
                  onChange={(event) => onComplete(item, event.target.checked)}
                />
                <button className="task-title" onClick={() => onEdit(item)}>
                  {item.title}
                </button>
              </div>
              <span>{deadline(item)}</span>
              <Category list={lists.find((list) => list.id === item.listId)} />
              <span>{item.completed ? "완료" : "예정"}</span>
            </div>
          ))}
          <button className="add-row" onClick={() => add("task")}>
            +&nbsp; 할 일 추가
          </button>
        </section>
      )}
      {saved && (
        <p className="local-status">
          <i className="dot" />
          모든 변경사항이 로컬에 저장됨
        </p>
      )}
    </section>
  );
}
