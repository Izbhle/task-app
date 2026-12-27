import { useCallback, useEffect, useRef, useState } from "react";
import { store, type Snapshot, type Change } from "../data/store";
import { advance, effective } from "../domain/schedule";
import { day, local } from "../domain/calendar";
import { RuleError } from "../domain/changes";

type Notice = { text: string; key: number; undo?: Change };
export type Save = (
  change: Change,
  message?: string,
  undoable?: boolean,
) => Promise<boolean>;
// Bind the submit handler to the database revision that populated the form.
export function useFormSave(save: Save) {
  const [submit] = useState(() => save);
  return submit;
}
export function useWorkspace() {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  const [notices, setNotices] = useState<Notice[]>([]);
  const seq = useRef(0);
  const busy = useRef(false);
  const notify = useCallback((text: string, undo?: Change) => {
    const key = ++seq.current;
    setNotices((prev) => [...prev.filter((n) => n.undo), { text, key, undo }]);
  }, []);
  const refresh = useCallback(async () => {
    try {
      const result = await store.transact();
      setSnapshot(result.snapshot);
      setNow(result.now);
    } catch {
      setError("Lokaler Speicher nicht verfügbar. Bitte erneut versuchen.");
    }
  }, []);
  const save: Save = async (change, message, undoable = false) => {
    if (!snapshot || busy.current) return false;
    busy.current = true;
    try {
      const result = await store.transact(snapshot.version, change, undoable);
      setSnapshot(result.snapshot);
      setNow(result.now);
      setError("");
      if (message) notify(message, result.undo);
      return true;
    } catch (e) {
      setError(
        e instanceof RuleError
          ? e.message
          : "Speichern fehlgeschlagen. Eingaben prüfen und erneut versuchen.",
      );
      await refresh();
      return false;
    } finally {
      busy.current = false;
    }
  };
  useEffect(() => {
    void refresh();
    const resume = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("focus", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("focus", resume);
    };
  }, [refresh]);
  const data = snapshot?.data;
  useEffect(() => {
    if (!data) return;
    let next = Math.min(local(day(now), 1), now + 60000);
    for (const t of data.tasks) {
      const end = effective(t, data);
      for (const at of [end - advance, end])
        if (at > now) next = Math.min(next, at);
    }
    const timer = setTimeout(refresh, Math.max(50, next - Date.now()));
    return () => clearTimeout(timer);
  }, [data, now, refresh]);
  return {
    data,
    now,
    save,
    error,
    setError,
    notify,
    refresh,
    notice: notices[0],
    dismiss: () => setNotices((n) => n.slice(1)),
    clear: () => setNotices([]),
  };
}
