import { useCallback, useEffect, useRef, useState } from "react";
import {
  type Snapshot,
  type Change,
  type createStore,
  type OnboardingStatus,
} from "../data/store";
import { advance, effective } from "../domain/schedule";
import { day, local } from "../domain/calendar";
import { RuleError } from "../domain/changes";
import type { Message, TextKey } from "../i18n/locale";
import { holdUpdate } from "./updateSafety";

export type Notice = {
  text: Message;
  key: number;
  undo?: Change;
  undoGroup?: string;
};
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
export function useWorkspace(
  store: Pick<ReturnType<typeof createStore>, "transact">,
  liveClock = true,
) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [existingWorkspace, setExistingWorkspace] = useState<boolean>();
  const [onboarding, setOnboarding] = useState<OnboardingStatus>();
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState<TextKey | null>(null);
  const [notices, setNotices] = useState<Notice[]>([]);
  const seq = useRef(0);
  const busy = useRef(false);
  const notify = useCallback(
    (text: Message, undo?: Change, undoGroup?: string) => {
      const key = ++seq.current;
      // Every notice has its own lifetime, independent of newer arrivals.
      setNotices((prev) => [{ text, key, undo, undoGroup }, ...prev]);
    },
    [],
  );
  const refresh = useCallback(async () => {
    const release = holdUpdate();
    try {
      const result = await store.transact();
      setExistingWorkspace((previous) => previous ?? result.hadWorkspace);
      setOnboarding(result.onboarding);
      setSnapshot(result.snapshot);
      setNow(result.now);
    } catch {
      setError("storageUnavailable");
    } finally {
      release();
    }
  }, [store]);
  const save: Save = async (change, message, undoable = false, undoGroup) => {
    if (!snapshot || busy.current) return false;
    busy.current = true;
    const release = holdUpdate();
    try {
      const result = await store.transact(snapshot.version, change, undoable);
      setOnboarding(result.onboarding);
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
      release();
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
    if (!data || !liveClock) return;
    let next = Math.min(local(day(now), 1), now + 60000);
    for (const t of data.tasks) {
      const end = effective(t, data);
      for (const at of [end - advance, end])
        if (at > now) next = Math.min(next, at);
    }
    const timer = setTimeout(refresh, Math.max(50, next - Date.now()));
    return () => clearTimeout(timer);
  }, [data, now, refresh, liveClock]);
  return {
    data,
    existingWorkspace,
    onboarding,
    now,
    save,
    error,
    setError,
    notify,
    refresh,
    notices,
    // Dismissing a unit without undoing it leaves earlier inverses for that goal stale.
    dismiss: (key: number, undone = false) => {
      setNotices((list) => {
        const target = list.find((n) => n.key === key);
        if (!target) return list;
        return list.filter(
          (n) =>
            n.key !== key &&
            (undone ||
              !target.undoGroup ||
              n.key > key ||
              n.undoGroup !== target.undoGroup),
        );
      });
    },
    clear: () => setNotices([]),
  };
}
