import { test } from "node:test";
import { equal, deepEqual, rejects } from "node:assert/strict";
import {
  boundedCutoverAllowed,
  historicalRunsExpired,
  verifyCutover,
  readHistoricalRunsPage,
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
  tag: "v0.5.0",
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

test("history reader authenticates only the exact guarded repository inventory endpoint", async () => {
  const calls = [];
  const token = "synthetic-job-token";
  const fetcher = async (url, options) => {
    calls.push({ url, options });
    return new Response(
      JSON.stringify({ total_count: deploys.length, workflow_runs: deploys }),
    );
  };
  const path = "/actions/runs?event=workflow_run&per_page=100&page=1";
  deepEqual(await readHistoricalRunsPage(path, { fetcher, token }), {
    total_count: deploys.length,
    workflow_runs: deploys,
  });
  equal(calls[0].url, "https://api.github.com/repos/Izbhle/task-app" + path);
  equal(calls[0].options.method, "GET");
  equal(calls[0].options.redirect, "error");
  equal(calls[0].options.cache, "no-store");
  deepEqual(calls[0].options.headers, {
    Authorization: "Bearer " + token,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  });
  for (const bad of [
    "/actions/runs",
    path + "&x=1",
    path.replace("page=1", "page=11"),
    path.replace("workflow_run", "pull_request"),
    "https://example.com" + path,
    "/../other" + path,
    path + "\n",
  ])
    await rejects(
      readHistoricalRunsPage(bad, { fetcher, token }),
      /Invalid historical release inventory endpoint/,
    );
  for (const bad of ["", " ", "token\nheader"])
    await rejects(
      readHistoricalRunsPage(path, { fetcher, token: bad }),
      /job-scoped GitHub token/,
    );
  equal(calls.length, 1);
});

test("history reader fails closed with sanitized diagnostics, without token fallback or retry", async () => {
  const token = "synthetic-private-token";
  const path = "/actions/runs?event=push&per_page=100&page=2";
  let attempts = 0;
  const fetcher = async () => {
    attempts++;
    return new Response(token, {
      status: 403,
      headers: {
        "x-ratelimit-remaining": "0",
        "retry-after": token,
      },
    });
  };
  await rejects(readHistoricalRunsPage(path, { fetcher, token }), {
    message:
      "Cannot verify historical release runs: 403 (x-ratelimit-remaining=0)",
  });
  equal(attempts, 1);
  await rejects(
    readHistoricalRunsPage(path, {
      token,
      fetcher: async () => {
        throw new Error(token);
      },
    }),
    { message: "Cannot reach historical release inventory" },
  );
  await rejects(
    readHistoricalRunsPage(path, {
      token,
      fetcher: async () => new Response(token),
    }),
    { message: "Invalid historical release inventory response" },
  );
  await rejects(
    verifyCutover(continuation, testRequest, {
      now,
      read: (path) => readHistoricalRunsPage(path, { fetcher, token }),
    }),
    /Cannot verify historical release runs: 403/,
  );
  equal(attempts, 2);
});

test("default cutover reader uses job token on every required inventory page", async (t) => {
  const token = "synthetic-job-token";
  const original = process.env.GH_TOKEN;
  process.env.GH_TOKEN = token;
  t.after(() => {
    if (original === undefined) delete process.env.GH_TOKEN;
    else process.env.GH_TOKEN = original;
  });
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(url);
    equal(options.headers.Authorization, "Bearer " + token);
    equal(options.redirect, "error");
    const rows = url.includes("workflow_run") ? deploys : tags;
    return new Response(
      JSON.stringify({ total_count: rows.length, workflow_runs: rows }),
    );
  });
  await verifyCutover(continuation, testRequest, { now });
  deepEqual(calls, [
    "https://api.github.com/repos/Izbhle/task-app/actions/runs?event=workflow_run&per_page=100&page=1",
    "https://api.github.com/repos/Izbhle/task-app/actions/runs?event=push&per_page=100&page=1",
  ]);
  delete process.env.GH_TOKEN;
  await rejects(
    verifyCutover(continuation, testRequest, { now }),
    /job-scoped GitHub token/,
  );
  equal(calls.length, 2);
});
