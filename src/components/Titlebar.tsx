import { getCurrentWindow } from "@tauri-apps/api/window";
import { isTauri } from "@tauri-apps/api/core";
import brandIcon from "../assets/figma/brand-18.svg";

export function Titlebar({
  capture = false,
  onClose,
}: {
  capture?: boolean;
  onClose?: () => void;
}) {
  const window = isTauri() ? getCurrentWindow() : null;
  return (
    <header
      className={`titlebar ${capture ? "compact-titlebar" : ""}`}
      data-tauri-drag-region
    >
      <img
        className="figma-icon"
        src={brandIcon}
        alt=""
        data-tauri-drag-region
      />
      <strong data-tauri-drag-region>Tact</strong>
      {!capture && (
        <span className="titlebar-slash" data-tauri-drag-region>
          /
        </span>
      )}
      <span className="titlebar-label" data-tauri-drag-region>
        {capture ? "빠른 추가" : "개인 워크스페이스"}
      </span>
      <div className="titlebar-space" data-tauri-drag-region />
      {capture ? (
        <button className="escape-button" onClick={onClose}>
          Esc
        </button>
      ) : (
        <div className="window-controls">
          <button aria-label="최소화" onClick={() => void window?.minimize()}>
            −
          </button>
          <button
            aria-label="최대화 또는 복원"
            onClick={() => void window?.toggleMaximize()}
          >
            □
          </button>
          <button
            aria-label="트레이로 숨기기"
            className="window-close"
            onClick={() => void window?.hide()}
          >
            ×
          </button>
        </div>
      )}
    </header>
  );
}
