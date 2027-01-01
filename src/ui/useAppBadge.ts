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
  const [failed, setFailed] = useState(false);
  const requesting = useRef(false);
  const last = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!active) return;
    function refresh() {
      setStatus(permission());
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
      return;
    }
    const desired = enabled ? count : 0;
    if (last.current === desired) return;
    last.current = desired;
    void (
      desired ? navigator.setAppBadge(desired) : navigator.clearAppBadge()
    ).catch(() => {
      last.current = undefined;
      setFailed(true);
    });
  }, [active, enabled, count, status]);

  async function request() {
    // Must run in the actual user gesture, before any asynchronous save or
    // other awaited work. Re-read OS state rather than retrying a denial.
    if (!active || !enabled || requesting.current) return;
    const current = permission();
    setStatus(current);
    if (current !== "default") return;
    requesting.current = true;
    setPending(true);
    setFailed(false);
    const release = holdUpdate();
    try {
      setStatus(await Notification.requestPermission());
    } catch {
      setStatus(permission());
      setFailed(true);
    } finally {
      requesting.current = false;
      setPending(false);
      release();
    }
  }

  return { status, pending, failed, request };
}

export type AppBadge = ReturnType<typeof useAppBadge>;
