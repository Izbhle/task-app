import { test } from "node:test";
import { equal, rejects } from "node:assert/strict";
import {
  boundedCutoverAllowed,
  historicalRunsExpired,
  verifyCutover,
} from "./deployment-guard.mjs";
import { legacyCutoverMarker } from "./deploy-site.mjs";
import legacyWindow from "./legacy-cutover-window.json" with { type: "json" };
import baseline from "./legacy-v0.4.4.json" with { type: "json" };

const now = Date.parse("2026-12-30T18:45:00Z");
const expiry = Date.parse(legacyWindow.expiresAt);
const deploys = legacyWindow.deployRuns,
  tags = legacyWindow.tagRuns;
const bootstrap = {
  operation: "deploy",
  target: "bootstrap",
  tag: baseline.tag,
  sha: baseline.sha,
  expectedState: "legacy-v0.4.4",
  acceptedCandidate: "ROUTING-ONLY@" + baseline.patchedWorker,
};
const continuation = {
  cutover: legacyCutoverMarker,
  prod: { tag: baseline.tag, sha: baseline.sha },
};
const testRequest = {
  operation: "tag",
  target: "test",
  tag: "v0.5.0-rc.1",
  sha: "a".repeat(40),
  expectedState: "b".repeat(64),
  acceptedCandidate: "ISOLATED-CONTEXT",
};
const edited = (runs, update) =>
  runs.map((run, i) => (i === 0 ? { ...run, ...update } : run));

test("bounded cutover permits only the pinned bootstrap and exact continuation marker during accepted window", () => {
  equal(boundedCutoverAllowed(deploys, tags, null, bootstrap, now), true);
  equal(
    boundedCutoverAllowed(deploys, tags, continuation, testRequest, now),
    true,
  );
  equal(boundedCutoverAllowed(deploys, tags, null, testRequest, now), false);
  equal(
    boundedCutoverAllowed(
      deploys,
      tags,
      null,
      { ...bootstrap, sha: "a".repeat(40) },
      now,
    ),
    false,
  );
  equal(
    boundedCutoverAllowed(
      deploys,
      tags,
      null,
      { ...bootstrap, expectedState: "b".repeat(64) },
      now,
    ),
    false,
  );
  equal(
    boundedCutoverAllowed(
      deploys,
      tags,
      null,
      { ...bootstrap, acceptedCandidate: "ROUTING-ONLY@" + "b".repeat(64) },
      now,
    ),
    false,
  );
  equal(
    boundedCutoverAllowed(deploys, tags, continuation, bootstrap, now),
    false,
  );
  equal(
    boundedCutoverAllowed(
      deploys,
      tags,
      { ...continuation, cutover: undefined },
      testRequest,
      now,
    ),
    false,
  );
  equal(
    boundedCutoverAllowed(
      deploys,
      tags,
      {
        ...continuation,
        cutover: { ...legacyCutoverMarker, snapshotSha256: "c".repeat(64) },
      },
      testRequest,
      now,
    ),
    false,
  );
  equal(
    boundedCutoverAllowed(
      deploys,
      tags,
      null,
      bootstrap,
      Date.parse(legacyWindow.notBefore) - 1,
    ),
    false,
  );
  equal(
    boundedCutoverAllowed(deploys, tags, continuation, testRequest, expiry + 1),
    false,
  );
});
test("unexpected historical activity, deletion, rerun or old jobs in flight invalidates bounded cutover", () => {
  for (const changed of [
    edited(deploys, { run_attempt: 2 }),
    edited(deploys, { updated_at: "2026-12-30T18:44:00Z" }),
    edited(deploys, { status: "queued", conclusion: null }),
    edited(deploys, { head_sha: "b".repeat(40) }),
    deploys.slice(1),
    [...deploys, { ...deploys[0], id: 99, created_at: "2026-12-30T18:44:00Z" }],
  ])
    equal(boundedCutoverAllowed(changed, tags, null, bootstrap, now), false);
  for (const changed of [
    edited(tags, { run_attempt: 2 }),
    edited(tags, { status: "in_progress", conclusion: null }),
    tags.slice(1),
    [...tags, { ...tags[0], id: 99 }],
  ])
    equal(
      boundedCutoverAllowed(deploys, changed, continuation, testRequest, now),
      false,
    );
});
test("expiry ordinary guard only passes after verified 30 days and completion; no permanent exception", () => {
  equal(historicalRunsExpired(deploys, now), false);
  equal(historicalRunsExpired(deploys, expiry), false);
  equal(historicalRunsExpired(deploys, expiry + 1), true);
  equal(
    historicalRunsExpired(
      edited(deploys, { status: "in_progress", conclusion: null }),
      expiry + 1,
    ),
    false,
  );
  equal(
    historicalRunsExpired(
      edited(deploys, { created_at: "unverified" }),
      expiry + 1,
    ),
    false,
  );
  equal(
    historicalRunsExpired(
      [...deploys, { ...deploys[0], created_at: "2027-01-28T16:00:24Z" }],
      expiry + 1,
    ),
    false,
  );
});
test("actual gate reads complete legacy inventories, refuses unexpected and falls back only to verified expiry", async () => {
  const read =
    (d = deploys, t = tags) =>
    async (path) => {
      const rows = path.includes("workflow_run")
        ? d
        : [
            ...t,
            {
              ...deploys[0],
              id: 999,
              workflow_id: 999,
              path: ".github/workflows/check.yml",
              event: "push",
            },
          ];
      return { total_count: rows.length, workflow_runs: rows };
    };
  await verifyCutover(null, bootstrap, { read: read(), now });
  await verifyCutover(continuation, testRequest, { read: read(), now });
  await rejects(
    verifyCutover(null, bootstrap, {
      read: read(edited(deploys, { run_attempt: 2 })),
      now,
    }),
  );
  await rejects(verifyCutover(null, bootstrap, { read: read([], []), now }));
  await rejects(
    verifyCutover(null, bootstrap, {
      read: read(deploys, edited(tags, { status: "queued", conclusion: null })),
      now,
    }),
  );
  await rejects(
    verifyCutover(null, bootstrap, {
      read: async () => ({ total_count: 11, workflow_runs: deploys }),
      now,
    }),
  );
  await verifyCutover(continuation, testRequest, {
    read: read(),
    now: expiry + 1,
  });
  await verifyCutover(null, bootstrap, { read: read(), now: expiry + 1 });
  await rejects(
    verifyCutover(null, bootstrap, {
      read: read(edited(deploys, { run_attempt: 2 })),
      now: expiry + 1,
    }),
  );
  await rejects(
    verifyCutover(null, bootstrap, { read: read([], []), now: expiry + 1 }),
  );

  await rejects(
    verifyCutover(continuation, testRequest, {
      read: read(edited(deploys, { created_at: "2027-01-28T16:00:24Z" })),
      now: expiry + 1,
    }),
  );
  await rejects(
    verifyCutover(continuation, testRequest, {
      read: read(edited(deploys, { status: "queued", conclusion: null })),
      now: expiry + 1,
    }),
  );
});
