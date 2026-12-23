import { useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Repeat2 } from "lucide-react";
import type { Draft, Item, List } from "../../types";
import {
  dateKey,
  minutes,
  monday,
  newDraft,
  occursOn,
  shiftDate,
  timeKey,
  useToday,
} from "../../lib/dates";
import { Button } from "../../components/ui";

const HOUR_HEIGHT = 58;
const HOURS = Array.from({ length: 24 }, (_, index) => index);
const CATEGORY_SURFACES: Record<string, string> = {
  "#4052b5": "var(--accent-surface)",
  "#506977": "var(--personal-surface)",
  "#80647e": "var(--project-surface)",
};

function eventSurface(color: string) {
  return CATEGORY_SURFACES[color.toLowerCase()] ??
    `color-mix(in srgb, ${color} 9%, white)`;
}

interface PositionedEvent {
  item: Item;
  start: number;
  end: number;
  column: number;
  columns: number;
}

function positionEvents(items: Item[]): PositionedEvent[] {
  const sorted = items
    .filter((item) => !!item.startTime && !!item.endTime)
    .map((item) => ({
      item,
      start: minutes(item.startTime!),
      end: minutes(item.endTime!),
      column: 0,
      columns: 1,
    }))
    .sort((a, b) => a.start - b.start || b.end - a.end);
  let group: PositionedEvent[] = [];
  let columnEnds: number[] = [];
  let groupEnd = -1;
  function finishGroup() {
    for (const item of group) item.columns = columnEnds.length;
    group = [];
    columnEnds = [];
    groupEnd = -1;
  }
  for (const event of sorted) {
    if (event.start >= groupEnd) finishGroup();
    let column = columnEnds.findIndex((end) => end <= event.start);
    if (column < 0) column = columnEnds.length;
    columnEnds[column] = event.end;
    event.column = column;
    groupEnd = Math.max(groupEnd, event.end);
    group.push(event);
  }
  finishGroup();
  return sorted;
}

interface Props {
  selected: Date;
  focusTime: string | null;
  items: Item[];
  lists: List[];
  onDate: (date: Date) => void;
  onAdd: (draft: Draft) => void;
  onEdit: (item: Item) => void;
  onChat: () => void;
}

export function Calendar({
  selected,
  focusTime,
  items,
  lists,
  onDate,
  onAdd,
  onEdit,
  onChat,
}: Props) {
  const [mode, setMode] = useState<"week" | "day">("week");
  const scrollRef = useRef<HTMLDivElement>(null);
  const start = mode === "week" ? monday(selected) : selected;
  const days = Array.from({ length: mode === "week" ? 7 : 1 }, (_, index) =>
    shiftDate(start, index),
  );
  const end = days[days.length - 1];
  const today = useToday();
  const events = items.filter((item) => item.kind === "event");
  const dayEvents = days.map((day) =>
    events.filter((item) => occursOn(item, dateKey(day))),
  );
  const selectedDate = selected.toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "long",
  });
  const dateRange =
    mode === "week"
      ? `${start.getMonth() + 1}월 ${start.getDate()}일 – ${start.getMonth() === end.getMonth() ? "" : `${end.getMonth() + 1}월 `}${end.getDate()}일`
      : selected.toLocaleDateString("ko-KR", {
          month: "long",
          day: "numeric",
          weekday: "long",
        });

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 8 * HOUR_HEIGHT;
  }, []);

  useLayoutEffect(() => {
    const viewport = scrollRef.current;
    if (!focusTime || !viewport) return;
    const offset = (minutes(focusTime) / 60) * HOUR_HEIGHT;
    if (
      offset < viewport.scrollTop ||
      offset + HOUR_HEIGHT > viewport.scrollTop + viewport.clientHeight
    ) {
      viewport.scrollTop = Math.max(0, offset - HOUR_HEIGHT);
    }
  }, [focusTime, selected]);

  function color(item: Item) {
    return lists.find((list) => list.id === item.listId)?.color ?? "#4052b5";
  }

  return (
    <section className="calendar-workspace">
      <header className="calendar-toolbar">
        <div>
          <h1>{selectedDate}</h1>
          <p>{dateRange}</p>
        </div>
        <div className="calendar-actions">
          <Button
            aria-label="이전"
            onClick={() =>
              onDate(shiftDate(selected, mode === "week" ? -7 : -1))
            }
          >
            <ChevronLeft size={14} />
          </Button>
          <Button onClick={() => onDate(new Date())}>오늘</Button>
          <Button
            aria-label="다음"
            onClick={() => onDate(shiftDate(selected, mode === "week" ? 7 : 1))}
          >
            <ChevronRight size={14} />
          </Button>
          <select
            className="calendar-select"
            aria-label="캘린더 보기"
            value={mode}
            onChange={(event) => setMode(event.target.value as "week" | "day")}
          >
            <option value="week">주간</option>
            <option value="day">일간</option>
          </select>
          <Button onClick={onChat}>일정 채팅</Button>
          <Button
            variant="primary"
            onClick={() => onAdd(newDraft("event", dateKey(selected)))}
          >
            + 추가
          </Button>
        </div>
      </header>
      <div
        className="calendar-grid calendar-days"
        style={{
          gridTemplateColumns: `63px repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <div />
        {days.map((day) => (
          <button
            key={dateKey(day)}
            className={`day-heading ${dateKey(day) === today ? "is-today" : ""}`}
            onClick={() => {
              onDate(day);
              setMode("day");
            }}
          >
            <span>{day.toLocaleDateString("ko-KR", { weekday: "short" })}</span>
            <strong>{day.getDate()}</strong>
          </button>
        ))}
      </div>
      <div
        className="calendar-grid all-day-row"
        style={{
          gridTemplateColumns: `63px repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <span className="all-day-label">종일</span>
        {dayEvents.map((events, index) => (
          <div className="all-day-cell" key={dateKey(days[index])}>
            {events
              .filter((item) => !item.startTime)
              .map((item) => (
                <button
                  key={item.id}
                  className="all-day-event"
                  style={{
                    color: color(item),
                    backgroundColor: eventSurface(color(item)),
                  }}
                  onClick={() => onEdit(item)}
                >
                  {item.title}
                </button>
              ))}
          </div>
        ))}
      </div>
      <div
        className="calendar-scroll"
        ref={scrollRef}
        tabIndex={0}
        aria-label="시간별 일정"
      >
        <div
          className="calendar-grid calendar-time-grid"
          style={{
            gridTemplateColumns: `63px repeat(${days.length}, minmax(0, 1fr))`,
          }}
        >
          <div className="time-labels">
            {HOURS.map((hour) => (
              <div className="time-label" key={hour}>
                {String(hour).padStart(2, "0")}:00
              </div>
            ))}
          </div>
          {days.map((day, dayIndex) => (
            <div
              className={`day-timetable ${dateKey(day) === today ? "current-day" : ""}`}
              key={dateKey(day)}
            >
              {HOURS.map((hour) => (
                <button
                  tabIndex={-1}
                  aria-label={`${dateKey(day)} ${hour}시 일정 추가`}
                  className="hour-cell"
                  key={hour}
                  onClick={(event) => {
                    const half =
                      event.clientY -
                        event.currentTarget.getBoundingClientRect().top >=
                      HOUR_HEIGHT / 2
                        ? 30
                        : 0;
                    onAdd(
                      newDraft(
                        "event",
                        dateKey(day),
                        timeKey(hour * 60 + half),
                      ),
                    );
                  }}
                />
              ))}
              {positionEvents(dayEvents[dayIndex]).map(
                ({ item, start, end, column, columns }) => {
                  const eventColor = color(item);
                  const height = Math.max(
                    23,
                    ((end - start) / 60) * HOUR_HEIGHT - 4,
                  );
                  const short = height < 36;
                  const focused =
                    focusTime === item.startTime &&
                    dateKey(day) === dateKey(selected);
                  return (
                    <button
                      key={item.id}
                      className={`calendar-event ${short ? "short-event" : ""}`}
                      title={`${item.title} ${item.startTime} – ${item.endTime}`}
                      onClick={() => onEdit(item)}
                      style={{
                        top: (start / 60) * HOUR_HEIGHT + 2,
                        height,
                        left: `calc(${(column / columns) * 100}% + 3px)`,
                        width: `calc(${100 / columns}% - 6px)`,
                        backgroundColor: eventSurface(eventColor),
                        borderLeftColor: eventColor,
                      }}
                    >
                      <span>
                        {item.title}
                        {item.recurrence !== "none" && <Repeat2 size={11} />}
                      </span>
                      <small style={{ color: short ? "var(--text)" : eventColor }}>
                        {short && "· "}
                        {item.startTime}
                        {!short && (focused || mode === "day")
                          ? ` – ${item.endTime}`
                          : ""}
                      </small>
                    </button>
                  );
                },
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
