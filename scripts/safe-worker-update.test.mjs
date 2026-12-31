import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { safeWorkerUpdate } from "./safe-worker-update.mjs";

async function activation(
  path,
  windows,
  source,
  type = "TASK_APP_SAFE_UPDATE",
) {
  let listener;
  let activated = 0;
  let done;
  runInNewContext(safeWorkerUpdate(path), {
    URL,
    self: {
      location: { origin: "https://izbhle.github.io" },
      clients: {
        matchAll(options) {
          assert.equal(options.type, "window");
          assert.equal(options.includeUncontrolled, true);
          return Promise.resolve(windows);
        },
      },
      skipWaiting() {
        activated++;
      },
      addEventListener(name, callback) {
        assert.equal(name, "message");
        listener = callback;
      },
    },
  });
  listener({
    source: source && { id: source },
    data: { type },
    waitUntil(promise) {
      done = promise;
    },
  });
  await done;
  return activated;
}

const prod = { id: "p", url: "https://izbhle.github.io/task-app/" };
const otherProd = {
  id: "p2",
  url: "https://izbhle.github.io/task-app/index.html",
};
const candidate = { id: "t", url: "https://izbhle.github.io/task-app/test/" };

test("only the sole requesting client of the exact app scope may activate", async () => {
  assert.equal(await activation("/task-app/", [prod, candidate], "p"), 1);
  assert.equal(await activation("/task-app/test/", [prod, candidate], "t"), 1);
  assert.equal(
    await activation("/task-app/", [prod, otherProd, candidate], "p"),
    0,
  );
  assert.equal(await activation("/task-app/", [candidate], "t"), 0);
  assert.equal(await activation("/task-app/", [prod], "other"), 0);
  assert.equal(await activation("/task-app/", [prod], null), 0);
  assert.equal(await activation("/task-app/", [prod], "p", "OTHER"), 0);
});
