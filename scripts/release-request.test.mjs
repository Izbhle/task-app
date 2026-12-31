import { test } from "node:test";
import { equal, deepEqual, throws, rejects } from "node:assert/strict";
import {
  parseRequest,
  authorizeComment,
  includedPullRequests,
  verifyCheck,
  verifyReleaseRequest,
  createImmutableTag,
} from "./release-request.mjs";

import { firstRolloutContext, firstRolloutReceipt } from "./deploy-site.mjs";
import baseline from "./legacy-v0.4.4.json" with { type: "json" };

const repository = "Izbhle/task-app",
  base = "a".repeat(40),
  merge1 = "b".repeat(40),
  merge2 = "c".repeat(40),
  head1 = "d".repeat(40),
  head2 = "e".repeat(40),
  digest = "f".repeat(64);
const candidateRequest = {
  operation: "deploy",
  target: "test",
  tag: "v0.5.0",
  sha: merge2,
  expectedState: digest,
  acceptedCandidate: "ISOLATED-CONTEXT",
  acceptedPrs: [],
  evidenceSha256: "",
};
const productionRequest = {
  ...candidateRequest,
  target: "prod",
  tag: "v0.5.0",
  acceptedCandidate: "v0.5.0@" + merge2,
  acceptedPrs: [14, 13],
  evidenceSha256: digest,
};
const body = (value) => "/task-app-release\n" + JSON.stringify(value);
function eventFor(request = candidateRequest) {
  const comment = {
    id: 500,
    user: { login: "Izbhle", type: "User" },
    author_association: "OWNER",
    body: body(request),
    created_at: "2026-12-30T00:00:00Z",
    updated_at: "2026-12-30T00:00:00Z",
    issue_url: "https://api.github.com/repos/" + repository + "/issues/14",
  };
  return {
    action: "created",
    repository: { full_name: repository },
    sender: { login: "Izbhle" },
    issue: { number: 14, pull_request: {} },
    comment,
  };
}
function pr(number, merge, head) {
  return {
    number,
    merged: true,
    merge_commit_sha: merge,
    base: { ref: "main", repo: { full_name: repository } },
    head: { sha: head, repo: { full_name: repository } },
  };
}
function fixture({
  tagged = merge2,
  state = { prod: { tag: "v0.4.4", sha: base }, test: null },
  event = eventFor(),
  badCheck = false,
  nonMerge = false,
  rollback = false,
  otherVersion = false,
  otherAnnotated = false,
} = {}) {
  const calls = [];
  const runGit = (...args) => {
    if (args[0] === "rev-parse") return args[2].split("^{commit}")[0];
    if (args[0] === "merge-base") {
      if (rollback && args[2] === state.test?.sha)
        throw new Error("Not a descendant of retained candidate");
      return "";
    }
    if (args[0] === "ls-remote") {
      if (args[3] === "refs/tags/v*")
        return otherVersion
          ? merge2 + "\trefs/tags/v0.5.9"
          : otherAnnotated
            ? head1 + "\trefs/tags/v0.5.9\n" + merge2 + "\trefs/tags/v0.5.9^{}"
            : "";
      if (!tagged) return "";
      return tagged + "\t" + args[3] + "^{}";
    }
    if (args[0] === "rev-list") return merge1 + "\n" + merge2;
    if (args[0] === "show")
      return args[3] === merge1
        ? state.prod.sha + " " + head1
        : nonMerge
          ? merge1
          : merge1 + " " + head2;
    throw new Error("Unexpected git call " + args);
  };
  const get = async (path) => {
    calls.push(path);
    if (path === "/issues/comments/500") return event.comment;
    if (path === "/pulls/13") return pr(13, merge1, head1);
    if (path === "/pulls/14") return pr(14, merge2, head2);
    if (path === "/commits/" + merge1 + "/pulls")
      return [pr(13, merge1, head1)];
    if (path === "/commits/" + merge2 + "/pulls")
      return [pr(14, merge2, head2)];
    if (path.startsWith("/actions/runs?")) {
      const params = new URLSearchParams(path.split("?")[1]),
        sha = params.get("head_sha"),
        event = params.get("event");
      const run = {
        id: 1,
        path: ".github/workflows/check.yml",
        event,
        head_sha: sha,
        head_repository: { full_name: repository },
        head_branch: event === "push" ? "main" : "feature",
        display_title:
          event === "push"
            ? "Check main @ " + sha
            : "Check PR #" + (sha === head1 ? 13 : 14) + " into main @ " + sha,
        pull_requests: [],

        status: "completed",
        conclusion: "success",
      };
      return {
        workflow_runs:
          badCheck && sha === head1
            ? [{ ...run, status: "queued", conclusion: null }, run]
            : [run],
      };
    }
    throw new Error("Unexpected API call " + path);
  };
  return {
    runGit,
    get,
    readState: async () => state,
    cutover: async () => {},
    calls,
  };
}
test("strict request schema, no unknown data or untrusted comment edits", () => {
  deepEqual(parseRequest(body(candidateRequest)), candidateRequest);
  deepEqual(parseRequest(body(productionRequest)).acceptedPrs, [13, 14]);
  for (const request of [
    { ...candidateRequest, notes: "private text" },
    { ...candidateRequest, sha: "main" },
    { ...candidateRequest, tag: "v0.5.0-rc.1" },
    { ...productionRequest, operation: "tag" },
    { ...productionRequest, acceptedCandidate: "v0.5.0-rc.1@" + merge2 },
    { ...productionRequest, evidenceSha256: "" },
    { ...productionRequest, acceptedPrs: [13, 13] },
    { ...candidateRequest, acceptedCandidate: "" },
    { ...candidateRequest, operation: "publish" },
  ])
    throws(() => parseRequest(body(request)));
  throws(() => parseRequest("anything else"));
  const event = eventFor();
  authorizeComment(event, event.comment);
  throws(() => authorizeComment({ ...event, action: "edited" }, event.comment));
  throws(() =>
    authorizeComment({ ...event, sender: { login: "other" } }, event.comment),
  );
  throws(() =>
    authorizeComment({ ...event, issue: { number: 14 } }, event.comment),
  );
  throws(() =>
    authorizeComment(event, {
      ...event.comment,
      updated_at: "2026-12-30T01:00:00Z",
    }),
  );
  throws(() =>
    authorizeComment(event, {
      ...event.comment,
      body: body(productionRequest),
    }),
  );
});
test("independently resolves every exact merge and latest passing PR/main checks", async () => {
  const event = eventFor(),
    deps = fixture({ event });
  const result = await verifyReleaseRequest(event, deps);
  deepEqual(result.includedPrs, [13, 14]);
  equal(result.requestId, 500);
  equal(
    deps.calls.some((path) => path.includes("head_sha=" + head1)),
    true,
  );
  equal(
    deps.calls.some((path) => path.includes("head_sha=" + head2)),
    true,
  );
  equal(
    deps.calls.some((path) =>
      path.includes("head_sha=" + merge2 + "&event=push"),
    ),
    true,
  );
  await rejects(
    verifyReleaseRequest(event, fixture({ event, badCheck: true })),
  );
  await rejects(
    includedPullRequests(base, merge2, fixture({ nonMerge: true })),
  );
  await rejects(
    verifyCheck(head1, "pull_request", fixture({ badCheck: true }).get, 13),
  );
  await rejects(verifyReleaseRequest(event, fixture({ event, tagged: head1 })));
  await rejects(verifyReleaseRequest(event, fixture({ event, tagged: null })));
  await rejects(
    verifyReleaseRequest(event, fixture({ event, otherVersion: true })),
  );
  await rejects(
    verifyReleaseRequest(event, fixture({ event, otherAnnotated: true })),
  );
});
test("production requires the same candidate and attested full PR set", async () => {
  const state = {
    prod: { tag: "v0.4.4", sha: base },
    test: { tag: "v0.5.0", sha: merge2, includedPrs: [13, 14] },
  };
  const event = eventFor(productionRequest);
  deepEqual(
    (await verifyReleaseRequest(event, fixture({ event, state }))).includedPrs,
    [13, 14],
  );
  for (const bad of [
    { ...productionRequest, acceptedPrs: [13] },
    { ...productionRequest, acceptedPrs: [13, 14, 15] },
    { ...productionRequest, acceptedCandidate: "v0.5.1@" + merge2 },
  ]) {
    const altered = eventFor(bad);
    await rejects(
      verifyReleaseRequest(altered, fixture({ event: altered, state })),
    );
  }
  await rejects(
    verifyReleaseRequest(
      event,
      fixture({
        event,
        state: { ...state, test: { ...state.test, tag: "v0.5.0-rc.1" } },
      }),
    ),
  );
  await rejects(
    verifyReleaseRequest(
      event,
      fixture({
        event,
        state: { ...state, test: { ...state.test, includedPrs: [13] } },
      }),
    ),
  );
});
test("explicit tag creation never deploys, reconciles existing tag and never moves it", async () => {
  const event = eventFor({ ...candidateRequest, operation: "tag" }),
    deps = fixture({ event, tagged: null });
  const request = await verifyReleaseRequest(event, deps);
  const calls = [];
  let tag = null;
  const runGit = (...args) =>
    args[3] === "refs/tags/v*" ? "" : tag ? tag + "\t" + args[3] + "^{}" : "";
  const api = async (path, method, payload) => {
    calls.push({ path, method, payload });
    if (path === "/git/tags") return { sha: head1 };
    if (path === "/git/refs") {
      tag = merge2;
      return { ref: payload.ref };
    }
    throw new Error("Unexpected write");
  };
  equal(await createImmutableTag(request, { runGit, api }), true);
  deepEqual(
    calls.map((c) => c.path),
    ["/git/tags", "/git/refs"],
  );
  equal(calls[0].payload.object, merge2);
  equal(calls[1].payload.ref, "refs/tags/v0.5.0");
  equal(await createImmutableTag(request, { runGit, api }), false);
  tag = head2;
  await rejects(createImmutableTag(request, { runGit, api }));
  await rejects(
    createImmutableTag({ ...request, operation: "deploy" }, { runGit, api }),
  );
  await rejects(
    createImmutableTag(request, {
      api,
      runGit: (...args) =>
        args[3] === "refs/tags/v*" ? merge2 + "\trefs/tags/v0.5.9" : "",
    }),
  );
  await rejects(
    createImmutableTag({ ...request, target: "prod" }, { runGit, api }),
  );
  equal(calls.length, 2);
});

test("a green different PR sharing the SHA cannot mask actual PR failure", async () => {
  const baseRun = {
    id: 1,
    path: ".github/workflows/check.yml",
    event: "pull_request",
    head_sha: head1,
    head_repository: { full_name: repository },
    status: "completed",
    conclusion: "success",
    display_title: "Check PR #13 into main @ " + head1,
    pull_requests: [],
  };
  const foreign = {
    ...baseRun,
    id: 2,
    display_title: "Check PR #99 into other @ " + head1,
  };
  const pending = { ...baseRun, status: "queued", conclusion: null };
  await rejects(
    verifyCheck(
      head1,
      "pull_request",
      async () => ({ workflow_runs: [foreign, pending, baseRun] }),
      13,
    ),
  );
  equal(
    await verifyCheck(
      head1,
      "pull_request",
      async () => ({ workflow_runs: [foreign, baseRun] }),
      13,
    ),
    1,
  );
  await rejects(
    verifyCheck(
      head1,
      "pull_request",
      async () => ({
        workflow_runs: [
          { ...baseRun, display_title: "Unbound PR", pull_requests: [] },
        ],
      }),
      13,
    ),
  );
  await rejects(
    verifyCheck(
      head1,
      "pull_request",
      async () => ({
        workflow_runs: [
          {
            ...baseRun,
            display_title: "Legacy PR",
            pull_requests: [
              { number: 13, base: { ref: "main" }, head: { sha: head1 } },
            ],
          },
        ],
      }),
      13,
    ),
  );
  await rejects(
    verifyCheck(
      head1,
      "pull_request",
      async () => ({
        workflow_runs: [
          {
            ...baseRun,
            pull_requests: [
              { number: 99, base: { ref: "other" }, head: { sha: head1 } },
            ],
          },
        ],
      }),
      13,
    ),
  );
});
test("new candidate must descend from the retained candidate revision", async () => {
  const event = eventFor({ ...candidateRequest, tag: "v0.5.1" });
  const retained = {
    prod: { tag: "v0.4.4", sha: base },
    test: { tag: "v0.5.0", sha: "f".repeat(40), includedPrs: [13, 14] },
  };
  await rejects(
    verifyReleaseRequest(
      event,
      fixture({ event, state: retained, rollback: true }),
    ),
  );
});

test("existing context is truthful only for the exact first bootstrap receipt", async () => {
  const request = {
    ...candidateRequest,
    acceptedCandidate: firstRolloutContext,
    expectedState: firstRolloutReceipt,
  };
  deepEqual(parseRequest(body(request)), request);
  throws(() => parseRequest(body({ ...request, expectedState: digest })));
  throws(() =>
    parseRequest(
      body({ ...productionRequest, acceptedCandidate: firstRolloutContext }),
    ),
  );
  const state = {
    prod: { tag: baseline.tag, sha: baseline.sha, bootstrap: true },
    test: null,
  };
  const event = eventFor(request);
  deepEqual(
    (await verifyReleaseRequest(event, fixture({ event, state }))).includedPrs,
    [13, 14],
  );
  const tagEvent = eventFor({ ...request, operation: "tag" });
  equal(
    (
      await verifyReleaseRequest(
        tagEvent,
        fixture({ event: tagEvent, state, tagged: null }),
      )
    ).operation,
    "tag",
  );
  for (const invalidState of [
    { ...state, prod: { ...state.prod, bootstrap: false } },
    { ...state, prod: { ...state.prod, sha: base } },
    {
      ...state,
      test: { tag: request.tag, sha: request.sha, includedPrs: [13, 14] },
    },
  ])
    await rejects(
      verifyReleaseRequest(event, fixture({ event, state: invalidState })),
    );
});
