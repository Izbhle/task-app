import { test } from "node:test";
import { deepEqual, rejects, equal, throws, match } from "node:assert/strict";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  readdir,
  rm,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  assertLiveState,
  legacyCutoverMarker,
  firstRolloutContext,
  firstRolloutReceipt,
  validateTransition,
  composeSite,
  patchLegacyWorker,
} from "./deploy-site.mjs";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const legacy = String.raw`a.cleanupOutdatedCaches(),a.registerRoute({allowlist:[/^\/task-app\//]})`;
const legacySha = "93e79fe8ca75c37fda68f85f7bfe8cf118faf6fd";
const revision = "a".repeat(40);
const bootstrapRequest = {
  includedPrs: [],
  acceptedPrs: [],
  evidenceSha256: "",
  requestId: 101,
};
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "task-app-deployment-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const create = async (name, worker = legacy, asset = "legacy") => {
    const where = join(root, name);
    await mkdir(join(where, "assets"), { recursive: true });
    for (const [path, content] of Object.entries({
      "index.html": name,
      "sw.js": worker,
      "manifest.webmanifest": name,
      "assets/app.js": asset,
    }))
      await writeFile(join(where, path), content);
    return where;
  };
  const fetcher =
    (directory) =>
    async (path, allow404 = false) => {
      try {
        return await readFile(join(directory, path));
      } catch (e) {
        if (allow404 && e.code === "ENOENT") return null;
        throw e;
      }
    };
  const legacyReceipt = {
    tag: "v0.4.4",
    sha: legacySha,
    patchedWorker: hash(patchLegacyWorker(legacy)),
    files: {
      "index.html": hash("legacy"),
      "sw.js": hash(legacy),
      "manifest.webmanifest": hash("legacy"),
      "assets/app.js": hash("legacy"),
    },
  };
  return { root, create, fetcher, legacyReceipt };
}
test("legacy routing bootstrap changes only the worker and rejects unknown patterns", async (t) => {
  const { root, create, fetcher, legacyReceipt } = await fixture(t);
  const source = await create("legacy");
  const output = join(root, "bootstrap");
  await rejects(
    composeSite({
      ...bootstrapRequest,
      target: "bootstrap",
      tag: "v0.4.4",
      sha: legacySha,
      expectedState: "legacy-v0.4.4",
      acceptedCandidate: "",
      legacyReceipt,
      source,
      output,
      fetcher: fetcher(source),
    }),
  );
  equal(
    await composeSite({
      ...bootstrapRequest,
      target: "bootstrap",
      tag: "v0.4.4",
      sha: legacySha,
      expectedState: "legacy-v0.4.4",
      acceptedCandidate: "ROUTING-ONLY@" + legacyReceipt.patchedWorker,
      legacyReceipt,
      source,
      output,
      fetcher: fetcher(source),
    }),
    true,
  );
  equal(await readFile(join(output, "index.html"), "utf8"), "legacy");
  deepEqual(
    JSON.parse(await readFile(join(output, "deployment.json"))).cutover,
    legacyCutoverMarker,
    firstRolloutContext,
    firstRolloutReceipt,
    validateTransition,
  );
  match(await readFile(join(output, "sw.js"), "utf8"), /index/);
  throws(() => patchLegacyWorker("changed"));
  equal((await readdir(output)).includes("test"), false);
});
test("candidate preserves stable files; promotion needs exact accepted SHA and identical assets", async (t) => {
  const { root, create, fetcher, legacyReceipt } = await fixture(t);
  const source = await create("legacy");
  const boot = join(root, "boot");
  await composeSite({
    ...bootstrapRequest,
    target: "bootstrap",
    tag: "v0.4.4",
    sha: legacySha,
    expectedState: "legacy-v0.4.4",
    acceptedCandidate: "ROUTING-ONLY@" + legacyReceipt.patchedWorker,
    legacyReceipt,
    source,
    output: boot,
    fetcher: fetcher(source),
  });
  const candidate = await create(
    "candidate",
    "new test worker",
    "same application",
  );
  const stateHash = hash(await readFile(join(boot, "deployment.json")));
  const testOutput = join(root, "candidate-output");
  const args = {
    target: "test",
    includedPrs: [13, 14],
    acceptedPrs: [],
    evidenceSha256: "",
    requestId: 102,
    tag: "v0.5.0",
    sha: revision,
    expectedState: stateHash,
    acceptedCandidate: "ISOLATED-CONTEXT",
    source: candidate,
    output: testOutput,
    fetcher: fetcher(boot),
  };
  await rejects(composeSite({ ...args, expectedState: "wrong" }));
  await rejects(composeSite({ ...args, acceptedCandidate: "" }));
  equal(await composeSite(args), true);
  const receipt = JSON.parse(
    await readFile(join(testOutput, "deployment.json")),
  );
  deepEqual(receipt.cutover, legacyCutoverMarker);
  for (const path of Object.keys(receipt.prod.files))
    deepEqual(
      await readFile(join(testOutput, path)),
      await readFile(join(boot, path)),
    );
  const newState = hash(await readFile(join(testOutput, "deployment.json")));
  await rejects(
    composeSite({
      ...args,
      tag: "v0.5.1",
      sha: "d".repeat(40),
      includedPrs: [13],
      expectedState: newState,
      output: join(root, "stale-candidate"),
      fetcher: fetcher(testOutput),
    }),
  );

  equal(
    await composeSite({
      ...args,
      expectedState: newState,
      output: join(root, "replay"),
      fetcher: fetcher(testOutput),
    }),
    false,
  );
  const prod = await create(
    "production",
    "new prod worker",
    "same application",
  );
  const prodArgs = {
    target: "prod",
    includedPrs: [13, 14],
    acceptedPrs: [13, 14],
    evidenceSha256: "c".repeat(64),
    requestId: 103,
    tag: "v0.5.0",
    sha: revision,
    expectedState: newState,
    acceptedCandidate: "v0.5.0@" + revision,
    source: prod,
    output: join(root, "promoted"),
    fetcher: fetcher(testOutput),
  };
  await rejects(composeSite({ ...prodArgs, acceptedCandidate: "" }));
  await rejects(composeSite({ ...prodArgs, sha: "b".repeat(40) }));
  await rejects(composeSite({ ...prodArgs, acceptedPrs: [13] }));
  await rejects(composeSite({ ...prodArgs, acceptedPrs: [13, 14, 15] }));
  await rejects(composeSite({ ...prodArgs, acceptedPrs: [13, 13] }));
  await rejects(
    composeSite({ ...prodArgs, includedPrs: [13], acceptedPrs: [13] }),
  );
  await rejects(composeSite({ ...prodArgs, evidenceSha256: "" }));
  const different = await create(
    "different",
    "new prod worker",
    "different application",
  );
  await rejects(
    composeSite({ ...prodArgs, source: different, output: join(root, "diff") }),
  );
  equal(await composeSite(prodArgs), true);
  deepEqual(
    await readFile(join(prodArgs.output, "test/assets/app.js")),
    await readFile(join(testOutput, "test/assets/app.js")),
  );
  const promoted = JSON.parse(
    await readFile(join(prodArgs.output, "deployment.json")),
  );
  equal(promoted.prod.sha, revision);
  deepEqual(promoted.cutover, legacyCutoverMarker);
  deepEqual(promoted.prod.acceptance.prs, [13, 14]);
  equal(promoted.prod.acceptance.evidenceSha256, "c".repeat(64));
  const promotedDigest = hash(
    await readFile(join(prodArgs.output, "deployment.json")),
  );
  await assertLiveState(promotedDigest, fetcher(prodArgs.output));
  await rejects(assertLiveState(newState, fetcher(prodArgs.output)));
  equal(promoted.prod.tag, promoted.test.tag);
  equal(promoted.prod.acceptance.candidateTag, promoted.test.tag);
  // Current production may contain the legacy RC receipt pair. Read and
  // preserve it unchanged while staging a newer regular tag; never promote
  // or rename a legacy test tag under the new protocol.
  const legacyState = structuredClone(promoted);
  legacyState.test.tag = "v0.5.0-rc.1";
  legacyState.prod.acceptance.candidateTag = legacyState.test.tag;
  await writeFile(
    join(prodArgs.output, "deployment.json"),
    JSON.stringify(legacyState),
  );
  const legacyStateDigest = hash(
    await readFile(join(prodArgs.output, "deployment.json")),
  );
  deepEqual(
    await assertLiveState(legacyStateDigest, fetcher(prodArgs.output)),
    legacyState,
  );
  const next = {
    ...args,
    tag: "v0.5.1",
    sha: "d".repeat(40),
    includedPrs: [15],
    expectedState: legacyStateDigest,
    fetcher: fetcher(prodArgs.output),
    output: join(root, "regular-after-legacy"),
  };
  await rejects(composeSite({ ...next, tag: "v0.5.1-rc.1" }));
  await rejects(composeSite({ ...next, tag: "v0.5.0" }));
  await rejects(composeSite({ ...next, sha: revision }));
  await rejects(
    composeSite({
      ...prodArgs,
      expectedState: legacyStateDigest,
      fetcher: fetcher(prodArgs.output),
      tag: "v0.5.1",
      acceptedCandidate: "v0.5.0-rc.1@" + revision,
    }),
  );
  equal(await composeSite(next), true);
  const nextState = JSON.parse(
    await readFile(join(next.output, "deployment.json")),
  );
  deepEqual(nextState.prod, legacyState.prod);
  equal(nextState.test.tag, "v0.5.1");
  // Restore fixture receipt for the subsequent changed-byte verification.
  await writeFile(
    join(prodArgs.output, "deployment.json"),
    JSON.stringify(promoted, null, 2) + "\n",
  );
  await writeFile(
    join(prodArgs.output, "test/assets/app.js"),
    "unexpected change",
  );
  await rejects(assertLiveState(promotedDigest, fetcher(prodArgs.output)));
});

test("explicit snapshot fallback needs pinned bytes and exact patch approval", async (t) => {
  const { root, create, fetcher, legacyReceipt } = await fixture(t);
  const live = await create("legacy");
  const args = {
    ...bootstrapRequest,
    target: "bootstrap",
    tag: "v0.4.4",
    sha: legacySha,
    expectedState: "legacy-v0.4.4",
    acceptedCandidate: "ROUTING-ONLY-SNAPSHOT@" + legacyReceipt.patchedWorker,
    legacyReceipt,
    source: join(root, "missing-rebuild"),
    output: join(root, "snapshot"),
    fetcher: fetcher(live),
  };
  await rejects(
    composeSite({
      ...args,
      acceptedCandidate: "ROUTING-ONLY@" + legacyReceipt.patchedWorker,
    }),
  );
  equal(await composeSite(args), true);
  await writeFile(join(live, "assets/app.js"), "changed");
  await rejects(composeSite({ ...args, output: join(root, "refused") }));
});

test("first rollout context permits only pinned bootstrap, not reuse or production acceptance", () => {
  const request = {
    target: "test",
    tag: "v0.5.0",
    sha: revision,
    expectedState: firstRolloutReceipt,
    acceptedCandidate: firstRolloutContext,
    includedPrs: [13, 14],
    acceptedPrs: [],
    evidenceSha256: "",
    requestId: 104,
  };
  const state = {
    prod: { tag: "v0.4.4", sha: legacySha, bootstrap: true },
    test: null,
  };
  equal(validateTransition(request, state), "deploy");
  for (const bad of [
    { ...request, expectedState: "a".repeat(64) },
    { ...request, evidenceSha256: "a".repeat(64) },
    { ...request, acceptedPrs: [13, 14] },
    { ...request, target: "prod", tag: "v0.5.0" },
  ])
    throws(() => validateTransition(bad, state));
  throws(() => validateTransition(request, null));
  throws(() =>
    validateTransition(request, {
      ...state,
      prod: { ...state.prod, bootstrap: false },
    }),
  );
  throws(() =>
    validateTransition(request, {
      ...state,
      test: { tag: request.tag, sha: request.sha },
    }),
  );
  throws(() =>
    validateTransition(request, {
      ...state,
      test: { tag: "v0.5.0", sha: "b".repeat(40) },
    }),
  );
});
