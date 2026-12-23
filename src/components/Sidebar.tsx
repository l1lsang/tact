import { Plus } from "lucide-react";
import searchIcon from "../assets/figma/search.svg";
import checkSquareIcon from "../assets/figma/check-square.svg";
import inboxIcon from "../assets/figma/inbox.svg";
import messageCircleIcon from "../assets/figma/message-circle.svg";
import settingsIcon from "../assets/figma/settings.svg";
import type { List } from "../types";

export type Page = "today" | "inbox" | "calendar" | "tasks" | `list:${number}`;

interface Props {
  page: Page;
  lists: List[];
  todayCount: number;
  inboxCount: number;
  shortcut: string | null;
  onNavigate: (page: Page) => void;
  onSearch: () => void;
  onCapture: () => void;
  onChat: () => void;
  onSettings: () => void;
  onAddList: () => void;
  chatOpen: boolean;
}

export function Sidebar(props: Props) {
  const navigation = [
    {
      id: "today" as const,
      name: "오늘",
      icon: <img className="figma-icon" src={checkSquareIcon} alt="" />,
      count: props.todayCount,
    },
    {
      id: "inbox" as const,
      name: "인박스",
      icon: <img className="figma-icon" src={inboxIcon} alt="" />,
      count: props.inboxCount,
    },
    {
      id: "calendar" as const,
      name: "캘린더",
      icon: <span className="calendar-mini">{new Date().getDate()}</span>,
    },
    {
      id: "tasks" as const,
      name: "모든 할 일",
      icon: <img className="figma-icon" src={checkSquareIcon} alt="" />,
    },
  ];
  return (
    <aside className="sidebar">
      <button className="sidebar-action" onClick={props.onSearch}>
        <img className="figma-icon" src={searchIcon} alt="" />
        <span>검색</span>
        <kbd>Ctrl K</kbd>
      </button>
      <button
        className="sidebar-action capture-shortcut"
        onClick={props.onCapture}
      >
        <span className="accent">+&nbsp; 빠른 추가</span>
        <kbd>{props.shortcut?.replace(/\+/g, " ") ?? ""}</kbd>
      </button>
      <div className="sidebar-section">워크스페이스</div>
      <nav aria-label="워크스페이스">
        {navigation.map((item) => (
          <button
            key={item.id}
            aria-current={props.page === item.id ? "page" : undefined}
            className={`nav-item ${props.page === item.id ? "active" : ""}`}
            onClick={() => props.onNavigate(item.id)}
          >
            {item.icon}
            <span>{item.name}</span>
            {item.count !== undefined && <small>{item.count}</small>}
          </button>
        ))}
        <button
          className="nav-item"
          aria-pressed={props.chatOpen}
          onClick={props.onChat}
        >
          <img className="figma-icon" src={messageCircleIcon} alt="" />
          <span>일정 채팅</span>
        </button>
      </nav>
      <div className="sidebar-section lists-heading">
        목록
        <button
          className="icon-button"
          aria-label="목록 추가"
          title="목록 추가"
          onClick={props.onAddList}
        >
          <Plus size={13} />
        </button>
      </div>
      <nav className="list-nav" aria-label="목록">
        {props.lists.map((list) => (
          <button
            className={`nav-item list-item ${props.page === `list:${list.id}` ? "active" : ""}`}
            key={list.id}
            onClick={() => props.onNavigate(`list:${list.id}`)}
          >
            <i className="dot" style={{ background: list.color }} />
            <span>{list.name}</span>
          </button>
        ))}
      </nav>
      <div className="flex-spacer" />
      <div className="sidebar-bottom">
        <button className="nav-item" onClick={props.onSettings}>
          <img className="figma-icon" src={settingsIcon} alt="" />
          <span>설정</span>
        </button>
      </div>
    </aside>
  );
}
