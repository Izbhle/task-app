import { useEffect, useRef, useState } from "react";
import { holdUpdate } from "./updateSafety";

type BadgePermission = NotificationPermission | "unsupported";
function permission(): BadgePermission {
  return typeof navigator.setAppBadge === "function" &&
    typeof navigator.clearAppBadge === "function" &&
    typeof Notification !== "undefined" &&
    typeof Notification.requestPermission === "function"
    ? Notification.permission
    : "unsupported";
}

// Only the real production workspace owns this controller. Practice and TEST
// cannot request an OS permission or update the installed icon.
export function useAppBadge(
  production: boolean,
  practice: boolean,
  enabled: boolean | undefined,
  count: number,
) {
  const active = production && !practice;
  const [status, setStatus] = useState<BadgePermission>(() =>
    production ? permission() : "unsupported",
  );
  const [pending, setPending] = useState(false);
  const [permissionFailed, setPermissionFailed] = useState(false);
  const [failedWrite, setFailedWrite] = useState<number>();
  const [writeRevision, nextWrite] = useState(0);
  const requesting = useRef(false);
  const last = useRef<{ count: number; failed: boolean } | undefined>(
    undefined,
  );
  const writing = useRef(false);

  useEffect(() => {
    if (!active) return;
    function refresh() {
      if (document.visibilityState === "hidden") return;
      const current = permission();
      setStatus(current);
      if (current !== "default") setPermissionFailed(false);
      if (last.current?.failed) {
        last.current = undefined;
        nextWrite((revision) => revision + 1);
      }
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [active]);

  useEffect(() => {
    if (!active || enabled === undefined) return;
    if (status !== "granted" || permission() !== "granted") {
      last.current = undefined;
      setFailedWrite(undefined);
      return;
    }
    const desired = enabled ? count : 0;
    // Serialize writes, including the clear on disable. A changed desired
    // value is evaluated again after the running operation settles. A failed
    // same-value write is attempted again only on a later foreground event.
    if (writing.current || last.current?.count === desired) return;
    const attempt = { count: desired, failed: false };
    last.current = attempt;
    writing.current = true;
    async function update() {
      try {
        await (desired
          ? navigator.setAppBadge(desired)
          : navigator.clearAppBadge());
        if (last.current === attempt) setFailedWrite(undefined);
      } catch {
        attempt.failed = true;
        if (last.current === attempt) setFailedWrite(desired);
      } finally {
        writing.current = false;
        nextWrite((revision) => revision + 1);
      }
    }
    void update();
  }, [active, enabled, count, status, writeRevision]);

  async function request() {
    // Must run in the actual user gesture, before any asynchronous save or
    // other awaited work. Re-read OS state rather than retrying a denial.
    if (!active || !enabled || requesting.current) return;
    const current = permission();
    setStatus(current);
    if (current !== "default") return;
    requesting.current = true;
    setPending(true);
    setPermissionFailed(false);
    const release = holdUpdate();
    try {
      setStatus(await Notification.requestPermission());
    } catch {
      setStatus(permission());
      setPermissionFailed(true);
    } finally {
      requesting.current = false;
      setPending(false);
      release();
    }
  }

  const failed =
    (enabled === true && status === "default" && permissionFailed) ||
    (status === "granted" && failedWrite === (enabled ? count : 0));
  return { status, pending, failed, request };
}

export type AppBadge = ReturnType<typeof useAppBadge>;
