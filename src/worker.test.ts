import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { resolveEnvironment } from "./environment";
import { registerScopedWorker } from "./worker";
import { createUpdateHold } from "./ui/updateSafety";

const origin = "https://izbhle.github.io";
const path = "/task-app/test/";
const scriptURL = origin + path + "sw.js";

class Worker extends EventTarget {
  state: ServiceWorkerState;
  scriptURL = scriptURL;
  postMessage = vi.fn();
  constructor(state: ServiceWorkerState) {
    super();
    this.state = state;
  }
}
class Registration extends EventTarget {
  scope = origin + path;
  active: Worker = new Worker("activated");
  waiting: Worker | null = new Worker("installed");
  installing = null;
  update = vi.fn(async () => {});
}
function setup(canReload: () => boolean) {
  const registration = new Registration();
  const serviceWorker = Object.assign(new EventTarget(), {
    controller: registration.active,
    register: vi.fn(async () => registration),
  });
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    body: { inert: false },
    querySelector: vi.fn(() => null),
    activeElement: null,
  });
  const win = Object.assign(new EventTarget(), {
    setInterval,
    clearInterval,
    setTimeout,
    clearTimeout,
  });
  const reload = vi.fn();
  vi.stubGlobal("document", doc);
  vi.stubGlobal("window", win);
  vi.stubGlobal("navigator", { serviceWorker, onLine: true });
  vi.stubGlobal("location", { origin, reload });
  const ready = vi.fn();
  const failure = vi.fn();
  const env = resolveEnvironment("test", "v0.7.0", { origin, pathname: path })!;
  const stop = registerScopedWorker(env, ready, failure, canReload);
  const pendingWorker = registration.waiting!;
  function activate() {
    pendingWorker.state = "activated";
    registration.active = pendingWorker;
    registration.waiting = null;
    serviceWorker.controller = pendingWorker;
    serviceWorker.dispatchEvent(new Event("controllerchange"));
    pendingWorker.dispatchEvent(new Event("statechange"));
  }
  return {
    stop,
    doc,
    win,
    registration,
    serviceWorker,
    reload,
    ready,
    failure,
    pendingWorker,
    activate,
  };
}
beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "setInterval",
      "clearInterval",
      "performance",
    ],
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("defers activation through a pending write and rechecks late input after activation", async () => {
  const guard = createUpdateHold();
  let editing = false;
  const pendingWrite = guard.hold();
  const app = setup(() => !editing && !guard.blocked());
  try {
    await vi.advanceTimersByTimeAsync(4000);
    expect(app.pendingWorker.postMessage).not.toHaveBeenCalled();
    pendingWrite();
    await vi.advanceTimersByTimeAsync(3000);
    expect(app.pendingWorker.postMessage).toHaveBeenCalledWith({
      type: "TASK_APP_SAFE_UPDATE",
    });
    // A user started editing while the worker was checking other clients.
    editing = true;
    app.doc.dispatchEvent(new Event("input"));
    app.activate();
    await vi.advanceTimersByTimeAsync(4000);
    expect(app.reload).not.toHaveBeenCalled();
    expect(app.doc.body.inert).toBe(false);
    // Saving starts another asynchronous transaction; the page stays intact.
    const save = guard.hold();
    editing = false;
    await vi.advanceTimersByTimeAsync(4000);
    expect(app.reload).not.toHaveBeenCalled();
    save();
    await vi.advanceTimersByTimeAsync(3000);
    expect(app.reload).toHaveBeenCalledTimes(1);
    expect(app.doc.body.inert).toBe(true);
  } finally {
    app.stop?.();
  }
});

it("a late client with a changed controller independently waits for safe state", async () => {
  let editing = true;
  const app = setup(() => !editing);
  try {
    await vi.advanceTimersByTimeAsync(4000);
    expect(app.pendingWorker.postMessage).not.toHaveBeenCalled();
    app.activate();
    await vi.advanceTimersByTimeAsync(5000);
    expect(app.reload).not.toHaveBeenCalled();
    editing = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(app.reload).toHaveBeenCalledTimes(1);
  } finally {
    app.stop?.();
  }
});

it("recovers a surviving document with bounded retries, then waits for foreground", async () => {
  const app = setup(() => true);
  try {
    await vi.advanceTimersByTimeAsync(3000);
    app.activate();
    expect(app.reload).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(app.doc.body.inert).toBe(false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(app.reload).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(30000);
    expect(app.reload).toHaveBeenCalledTimes(2);
    expect(app.doc.body.inert).toBe(false);
    app.win.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(3000);
    expect(app.reload).toHaveBeenCalledTimes(3);
  } finally {
    app.stop?.();
  }
});
