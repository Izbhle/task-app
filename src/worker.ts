import type { Environment } from "./environment";

// Keep the existing worker until the replacement finishes installing. Only ask
// the waiting worker for activation from a quiet, safe foreground client.
const idleDelay = 1500;
const updateInterval = 5 * 60 * 1000;
const reloadRecovery = 5000;

export function registerScopedWorker(
  environment: Environment,
  ready: () => void,
  failure: () => void,
  canReload: () => boolean,
) {
  let stopped = false;
  let registration: ServiceWorkerRegistration | undefined;
  let candidate: ServiceWorker | undefined;
  const workerURL = new URL(environment.path + "sw.js", location.origin).href;
  const ownController = () => {
    const controller = navigator.serviceWorker?.controller;
    return controller?.scriptURL === workerURL ? controller : null;
  };
  let previousController = ownController();
  let isReady = false;
  let replacement = false;
  let reloading = false;
  let reloadAttempts = 0;
  let retryAfter = -Infinity;
  let recoveryTimer: number | undefined;
  let checking = false;
  let lastCheck = -Infinity;
  let lastInteraction = performance.now();
  const pointers = new Set<number>();
  const workers = new Set<ServiceWorker>();
  const serviceWorker = navigator.serviceWorker;
  if (!serviceWorker) {
    failure();
    return;
  }

  function activity(event: Event) {
    lastInteraction = performance.now();
    if (typeof PointerEvent !== "undefined" && event instanceof PointerEvent) {
      if (event.type === "pointerdown") pointers.add(event.pointerId);
      else if (event.type === "pointerup" || event.type === "pointercancel")
        pointers.delete(event.pointerId);
    }
  }
  const interactionEvents = [
    "pointerdown",
    "pointerup",
    "pointercancel",
    "keydown",
    "input",
    "change",
    "click",
    "wheel",
    "scroll",
  ];
  const quiet = () =>
    !document.hidden &&
    pointers.size === 0 &&
    performance.now() - lastInteraction >= idleDelay &&
    !document.querySelector(
      '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]',
    ) &&
    !document.activeElement?.matches(
      'input:not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]',
    ) &&
    canReload();

  function considerUpdate() {
    if (stopped || reloading || !registration) return;
    if (!isReady && registration.active?.state === "activated") {
      isReady = true;
      ready();
    }
    if (registration.active && registration.waiting) {
      candidate = registration.waiting;
      watch(candidate);
    }
    const controller = ownController();
    if (previousController && controller && controller !== previousController)
      replacement = true;
    if (controller) previousController = controller;
    if (candidate?.state === "activated" && registration.active === candidate)
      replacement = true;
    if ((!replacement && !registration.waiting) || !quiet()) return;
    if (
      replacement &&
      registration.active?.state === "activated" &&
      performance.now() >= retryAfter
    ) {
      // The safety check and disabling new interactions are synchronous.
      // No other client is ever instructed to reload.
      reloading = true;
      reloadAttempts++;
      document.body.inert = true;
      // If navigation does not leave the document, restore the controls and
      // try once more after a backoff; then wait for a fresh foreground event.
      recoveryTimer = window.setTimeout(() => {
        document.body.inert = false;
        reloading = false;
        retryAfter =
          reloadAttempts >= 2 ? Infinity : performance.now() + reloadRecovery;
      }, reloadRecovery);
      try {
        location.reload();
      } catch {
        // The same bounded recovery covers an interrupted navigation.
      }
    } else if (candidate && candidate === registration.waiting) {
      // Older workers do not understand this message; they safely wait as before.
      // The waiting worker itself checks for other clients before activation.
      try {
        candidate.postMessage({ type: "TASK_APP_SAFE_UPDATE" });
      } catch {
        // A replaced/redundant candidate can disappear between observation and send.
      }
    }
  }
  function watch(worker: ServiceWorker | null | undefined) {
    if (!worker || workers.has(worker)) return;
    workers.add(worker);
    worker.addEventListener("statechange", considerUpdate);
  }
  function observe() {
    if (!registration || stopped) return;
    if (registration.active && registration.installing)
      candidate = registration.installing;
    watch(registration.installing);
    considerUpdate();
  }
  function check(force = false) {
    if (
      stopped ||
      !registration ||
      document.hidden ||
      !navigator.onLine ||
      checking ||
      (!force && performance.now() - lastCheck < updateInterval)
    )
      return;
    checking = true;
    lastCheck = performance.now();
    // Being offline or failing to fetch an update must not disable the cached app.
    void registration
      .update()
      .catch(() => {})
      .finally(() => {
        checking = false;
        observe();
      });
  }
  function resume() {
    if (document.hidden) {
      pointers.clear();
      return;
    }
    // A new foreground/online event may retry a previously interrupted reload.
    if (retryAfter === Infinity) {
      reloadAttempts = 0;
      retryAfter = -Infinity;
    }
    // A resumed user gets time to start their intended interaction.
    lastInteraction = performance.now();
    check(true);
    considerUpdate();
  }
  for (const event of interactionEvents)
    document.addEventListener(event, activity, true);
  document.addEventListener("visibilitychange", resume);
  window.addEventListener("focus", resume);
  window.addEventListener("pageshow", resume);
  window.addEventListener("online", resume);
  serviceWorker.addEventListener("controllerchange", considerUpdate);
  const timer = window.setInterval(() => {
    check();
    considerUpdate();
  }, 1000);

  void serviceWorker
    .register(environment.path + "sw.js", {
      scope: environment.path,
      updateViaCache: "none",
    })
    .then((registered) => {
      if (stopped) return;
      if (registered.scope !== new URL(environment.path, location.origin).href)
        throw new Error("Wrong worker scope");
      registration = registered;
      registered.addEventListener("updatefound", observe);
      observe();
      check(true);
    })
    .catch(() => {
      if (!stopped) failure();
    });
  return () => {
    stopped = true;
    window.clearInterval(timer);
    if (recoveryTimer !== undefined) window.clearTimeout(recoveryTimer);
    if (reloading) document.body.inert = false;
    for (const event of interactionEvents)
      document.removeEventListener(event, activity, true);
    document.removeEventListener("visibilitychange", resume);
    window.removeEventListener("focus", resume);
    window.removeEventListener("pageshow", resume);
    window.removeEventListener("online", resume);
    serviceWorker.removeEventListener("controllerchange", considerUpdate);
    registration?.removeEventListener("updatefound", observe);
    workers.forEach((worker) =>
      worker.removeEventListener("statechange", considerUpdate),
    );
  };
}
