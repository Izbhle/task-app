import type { Environment } from "./environment";

// Wait for the old windows to close; never force-reload drafts.
export function registerScopedWorker(
  environment: Environment,
  ready: () => void,
  update: () => void,
  failure: () => void,
) {
  let stopped = false;
  let registration: ServiceWorkerRegistration | undefined;
  const workers = new Set<ServiceWorker>();
  const onState = () => {
    if (stopped || !registration) return;
    if (registration.active?.state === "activated") ready();
    if (registration.waiting && registration.active) update();
  };
  const observe = () => {
    if (!registration || stopped) return;
    const worker = registration.installing;
    if (worker && !workers.has(worker)) {
      workers.add(worker);
      worker.addEventListener("statechange", onState);
    }
    onState();
  };
  if (!navigator.serviceWorker) {
    failure();
    return;
  }
  void navigator.serviceWorker
    .register(environment.path + "sw.js", {
      scope: environment.path,
      updateViaCache: "none",
    })
    .then((registered) => {
      if (stopped) return;
      registration = registered;
      if (registered.scope !== new URL(environment.path, location.origin).href)
        throw new Error("Wrong worker scope");
      registered.addEventListener("updatefound", observe);
      observe();
    })
    .catch(() => {
      if (!stopped) failure();
    });
  return () => {
    stopped = true;
    registration?.removeEventListener("updatefound", observe);
    workers.forEach((worker) =>
      worker.removeEventListener("statechange", onState),
    );
  };
}
