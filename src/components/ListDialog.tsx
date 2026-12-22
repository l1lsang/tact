import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../lib/api";
import { useWorkspace } from "../stores/workspace";
import type { List } from "../types";
import { Button, ErrorText, Modal } from "./ui";

export function ListDialog({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (list: List) => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#4052b5");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = useWorkspace((state) => state.load);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const list = await api.addList(name, color);
      await load();
      onSaved(list);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="새 목록" onClose={onClose}>
      <form
        className="editor-form"
        onSubmit={submit}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <label>
          목록 이름
          <input
            autoFocus
            required
            maxLength={40}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label>
          색상
          <input
            type="color"
            value={color}
            onChange={(event) => setColor(event.target.value)}
          />
        </label>
        <ErrorText error={error} />
        <footer className="modal-actions">
          <span className="flex-spacer" />
          <Button onClick={onClose}>취소</Button>
          <Button
            variant="primary"
            type="submit"
            disabled={busy || !name.trim()}
          >
            목록 추가
          </Button>
        </footer>
      </form>
    </Modal>
  );
}
