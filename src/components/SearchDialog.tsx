import { useState } from "react";
import searchIcon from "../assets/figma/search.svg";
import type { Item, List } from "../types";
import { deadline } from "../lib/dates";
import { Category, Modal } from "./ui";

export function SearchDialog({
  items,
  lists,
  onSelect,
  onClose,
}: {
  items: Item[];
  lists: List[];
  onSelect: (item: Item) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase();
  const matches = items
    .filter((item) =>
      [
        item.title,
        item.date,
        lists.find((list) => list.id === item.listId)?.name,
      ].some((value) => value?.toLocaleLowerCase().includes(needle)),
    )
    .slice(0, 50);
  return (
    <Modal title="검색" onClose={onClose}>
      <div
        className="search-dialog"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <div className="search-input">
          <img className="figma-icon" src={searchIcon} alt="" />
          <input
            autoFocus
            value={query}
            placeholder="일정, 할 일, 목록 검색"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && matches.length === 1)
                onSelect(matches[0]);
            }}
          />
        </div>
        <div className="search-results">
          {matches.length === 0 && (
            <p className="empty-row">검색 결과가 없습니다.</p>
          )}
          {matches.map((item) => (
            <button
              key={item.id}
              onClick={() => onSelect(item)}
              className="search-result"
            >
              <span>
                <strong>{item.title}</strong>
                <small>
                  {item.kind === "event" ? "일정" : "할 일"} · {deadline(item)}
                </small>
              </span>
              <Category list={lists.find((list) => list.id === item.listId)} />
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
