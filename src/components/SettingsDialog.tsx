import { useEffect, useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { api, errorMessage } from "../lib/api";
import type { Settings } from "../types";
import { Button, ErrorText, Modal } from "./ui";

export function SettingsDialog({
  onClose,
  onChange,
}: {
  onClose: () => void;
  onChange: (settings: Settings) => void;
}) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    api
      .settings()
      .then(setSettings)
      .catch((error) => setError(errorMessage(error)));
  }, []);

  async function update(remove: boolean) {
    setBusy(true);
    setNotice("");
    setError(null);
    try {
      if (remove) await api.removeKey();
      else await api.setKey(key);
      setKey("");
      const updated = await api.settings();
      setSettings(updated);
      onChange(updated);
      setNotice(remove ? "API 키를 삭제했습니다." : "API 키를 저장했습니다.");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function updateAutostart(enabled: boolean) {
    if (!settings || busy) return;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const autostartEnabled = await api.setAutostart(enabled);
      const updated = { ...settings, autostartEnabled };
      setSettings(updated);
      onChange(updated);
      setNotice(
        autostartEnabled
          ? "Windows 로그인 시 Tact가 자동 실행됩니다."
          : "자동 실행을 해제했습니다.",
      );
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function testNotification() {
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      await api.testNotification();
      setNotice("Windows에 테스트 알림을 전송했습니다.");
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="설정" onClose={onClose}>
      <form
        className="settings-form"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void update(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <section className="settings-section">
          <h3>
            <KeyRound size={16} />
            OpenAI API
          </h3>
          <p className="muted">
            일정 채팅과 빠른 추가에 사용할 API 키입니다. Windows 자격 증명
            저장소에 저장되며, AI 요청 시 입력 내용과 필요한 초안 정보가
            OpenAI로 전송됩니다.
          </p>
          <button
            type="button"
            className="text-button accent settings-key-link"
            onClick={() =>
              void openUrl("https://platform.openai.com/api-keys").catch(
                (error) => setError(errorMessage(error)),
              )
            }
          >
            OpenAI API 키 발급 페이지 열기 ↗
          </button>
          <p className="key-status">
            <i
              className="dot"
              style={{
                backgroundColor: settings?.apiKeyConfigured
                  ? "#506977"
                  : "#b6b7be",
              }}
            />
            {settings
              ? settings.apiKeyConfigured
                ? "API 키 등록됨"
                : "API 키 미등록"
              : "설정 확인 중…"}
          </p>
          <label>
            API 키
            <input
              type="password"
              autoComplete="off"
              value={key}
              onChange={(event) => setKey(event.target.value)}
              placeholder="sk-…"
              maxLength={512}
            />
          </label>
          <div className="settings-actions">
            <Button
              variant="primary"
              type="submit"
              disabled={busy || !key.trim()}
            >
              키 저장
            </Button>
            {settings?.apiKeyConfigured && (
              <Button disabled={busy} onClick={() => void update(true)}>
                키 삭제
              </Button>
            )}
          </div>
        </section>
        <section className="settings-section">
          <h3>자동 실행</h3>
          <label className="settings-checkbox">
            <input
              type="checkbox"
              checked={settings?.autostartEnabled ?? false}
              disabled={!settings || busy}
              onChange={(event) => void updateAutostart(event.target.checked)}
            />
            Windows 로그인 시 Tact 자동 실행
          </label>
          <p className="muted">
            시스템 트레이에서 시작하여 일정 알림을 확인합니다.
          </p>
        </section>
        <section className="settings-section">
          <h3>Windows 알림</h3>
          <p className="muted">
            시간이 지정된 새 일정과 할 일은 시작 및 기한 시각에 기본 알림을
            보냅니다.
          </p>
          <div className="settings-actions">
            <Button disabled={busy} onClick={() => void testNotification()}>
              테스트 알림 보내기
            </Button>
          </div>
        </section>
        <section className="settings-section">
          <h3>빠른 추가 단축키</h3>
          <p>
            {settings?.shortcut ? (
              <kbd>{settings.shortcut.replace(/\+/g, " + ")}</kbd>
            ) : (
              "단축키를 사용할 수 없습니다. 트레이 또는 사이드바에서 빠른 추가를 열 수 있습니다."
            )}
          </p>
        </section>
        <section className="settings-section">
          <h3>로컬 저장소</h3>
          <p className="muted">
            일정과 할 일은 이 PC의 tact.db에 저장됩니다. 앱 창을 닫으면 시스템
            트레이에서 계속 실행됩니다.
          </p>
        </section>
        {notice && (
          <p className="success-text" role="status">
            {notice}
          </p>
        )}
        <ErrorText error={error} />
        <footer className="modal-actions">
          <span className="flex-spacer" />
          <Button onClick={onClose}>닫기</Button>
        </footer>
      </form>
    </Modal>
  );
}
