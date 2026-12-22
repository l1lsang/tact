import type { Draft, Item, Kind } from "../types";
import { useEffect, useState } from "react";

export function dateKey(date = new Date()): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function useToday(): string {
  const [today, setToday] = useState(() => dateKey());
  useEffect(() => {
    const update = () => setToday(dateKey());
    const timer = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return today;
}

export function fromDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function shiftDate(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function monday(date: Date): Date {
  return shiftDate(date, -((date.getDay() + 6) % 7));
}

export function formatDate(key: string, long = false): string {
  const date = fromDateKey(key);
  const label = date.toLocaleDateString("ko-KR", {
    month: "long",
    day: "numeric",
  });
  const weekday = date.toLocaleDateString("ko-KR", {
    weekday: long ? "long" : "short",
  });
  return `${label} ${long ? weekday : `(${weekday})`}`;
}

export function minutes(time: string): number {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function timeKey(value: number): string {
  const safe = Math.max(0, Math.min(1439, value));
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

export function durationLabel(item: Draft): string {
  if (!item.startTime || !item.endTime) return "종일";
  const total = minutes(item.endTime) - minutes(item.startTime);
  const hours = Math.floor(total / 60);
  const remaining = total % 60;
  return [hours && `${hours}시간`, remaining && `${remaining}분`]
    .filter(Boolean)
    .join(" ");
}

export function occursOn(item: Item, day: string): boolean {
  if (!item.date || item.date > day) return false;
  if (item.date === day || item.recurrence === "daily") return true;
  return (
    item.recurrence === "weekly" &&
    fromDateKey(item.date).getDay() === fromDateKey(day).getDay()
  );
}

export function newDraft(
  kind: Kind,
  date: string | null = dateKey(),
  start = "09:00",
  listId: number | null = null,
): Draft {
  return {
    kind,
    title: "",
    date,
    startTime: kind === "event" ? start : null,
    endTime: kind === "event" ? timeKey(minutes(start) + 60) : null,
    listId,
    reminderMinutes: kind === "event" && date ? 0 : null,
    recurrence: "none",
  };
}

export function deadline(item: Draft): string {
  if (!item.date) return "—";
  const date = item.date === dateKey() ? "오늘" : formatDate(item.date);
  return item.startTime ? `${date} ${item.startTime}` : date;
}
