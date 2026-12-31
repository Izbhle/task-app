import { useCallback, useEffect, useRef, useState } from "react";
import { type Snapshot, type Change } from "../data/store";
import { useEnvironment } from "./EnvironmentProvider";
import { advance, effective } from "../domain/schedule";
import { day, local } from "../domain/calendar";
import { RuleError } from "../domain/changes";
import type { Message, TextKey } from "../i18n/locale";

type Notice = { text: Message; key: number; undo?: Change; undoGroup?: string };
export type Save = (
  change: Change,
  message?: Message,
  undoable?: boolean,
  undoGroup?: string,
) => Promise<boolean>;
// Bind the submit handler to the database revision that populated the form.
export function useFormSave(save: Save) {
  const [submit] = useState(() => save);
  return submit;
}
export function useWorkspace() {
  const { store } = useEnvironment();
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [existingWorkspace, setExistingWorkspace] = useState<boolean>();
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState<TextKey | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const seq = useRef(0);
  const busy = useRef(false);
  const pending = useRef(0);
  const lastSettled = useRef(-Infinity);
  const isBusy = useCallback(
    () => pending.current > 0 || performance.now() - lastSettled.current < 1500,
    [],
  );
  const notify = useCallback(
    (text: Message, undo?: Change, undoGroup?: string) => {
      const key = ++seq.current;
      setNotices((prev) => {
        const pending = prev.filter((n) => n.undo);
        const next = { text, key, undo, undoGroup };
        // An inverse requires the exact record produced by its action.
        return undo ? [next, ...pending] : [...pending, next];
      });
    },
    [],
  );
  const refresh = useCallback(async () => {
    pending.current++;
    try {
      const result = await store.transact();
      setExistingWorkspace((previous) => previous ?? result.hadWorkspace);
      setSnapshot(result.snapshot);
      setNow(result.now);
    } catch {
      setError("storageUnavailable");
    } finally {
      pending.current--;
      lastSettled.current = performance.now();
    }
  }, [store]);
  const save: Save = async (change, message, undoable = false, undoGroup) => {
    if (!snapshot || busy.current) return false;
    busy.current = true;
    pending.current++;
    try {
      const result = await store.transact(snapshot.version, change, undoable);
      setSnapshot(result.snapshot);
      setNow(result.now);
      setError(null);
      if (message) notify(message, result.undo, undoGroup);
      return true;
    } catch (e) {
      setError(e instanceof RuleError ? e.code : "saveFailed");
      await refresh();
      return false;
    } finally {
      busy.current = false;
      pending.current--;
      lastSettled.current = performance.now();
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
  const notice = notices[0];
  return {
    data,
    existingWorkspace,
    isBusy,
    now,
    save,
    error,
    setError,
    notify,
    refresh,
    notice,
    // Dismissing a unit without undoing it leaves earlier inverses for that goal stale.
    dismiss: (undone = false) => {
      if (!notice) return;
      setNotices((list) =>
        list.filter(
          (n) =>
            n.key !== notice.key &&
            (undone ||
              !notice.undoGroup ||
              n.key > notice.key ||
              n.undoGroup !== notice.undoGroup),
        ),
      );
    },
    clear: () => setNotices([]),
  };
}
