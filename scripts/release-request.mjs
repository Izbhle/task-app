import { execFileSync } from "node:child_process";
import { appendFile, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  assertLiveState,
  canonicalPrs,
  firstRolloutContext,
  firstRolloutReceipt,
  validateTransition,
} from "./deploy-site.mjs";
import { verifyCutover } from "./deployment-guard.mjs";
import baseline from "./legacy-v0.4.4.json" with { type: "json" };

const repository = "Izbhle/task-app",
  owner = "Izbhle";
const apiBase = "https://api.github.com/repos/" + repository;
const shaPattern = /^[a-f0-9]{40}$/;
const digest = /^[a-f0-9]{64}$/;
const regularVersion = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const number = (n) => Number.isSafeInteger(n) && n > 0;
const sameLogin = (value) =>
  typeof value === "string" && value.toLowerCase() === owner.toLowerCase();

export function parseRequest(body) {
  if (
    typeof body !== "string" ||
    body.length > 8192 ||
    !body.startsWith("/task-app-release\n")
  )
    throw new Error("Missing exact release request marker");
  let request;
  try {
    request = JSON.parse(body.slice("/task-app-release\n".length));
  } catch {
    throw new Error("Malformed release request JSON");
  }
  const fields = [
    "operation",
    "target",
    "tag",
    "sha",
    "expectedState",
    "acceptedCandidate",
    "acceptedPrs",
    "evidenceSha256",
  ].sort();
  if (
    !request ||
    typeof request !== "object" ||
    Array.isArray(request) ||
    JSON.stringify(Object.keys(request).sort()) !== JSON.stringify(fields)
  )
    throw new Error("Release request fields do not match schema");
  if (
    !["tag", "deploy"].includes(request.operation) ||
    !["bootstrap", "test", "prod"].includes(request.target) ||
    typeof request.tag !== "string" ||
    !regularVersion.test(request.tag) ||
    typeof request.sha !== "string" ||
    !shaPattern.test(request.sha) ||
    typeof request.expectedState !== "string" ||
    !(
      request.expectedState === "legacy-v0.4.4" ||
      digest.test(request.expectedState)
    ) ||
    typeof request.acceptedCandidate !== "string" ||
    typeof request.evidenceSha256 !== "string"
  )
    throw new Error("Invalid release request values");
  const acceptedPrs = canonicalPrs(request.acceptedPrs, true);
  if (request.target === "bootstrap") {
    if (
      request.operation !== "deploy" ||
      request.expectedState !== "legacy-v0.4.4" ||
      acceptedPrs.length ||
      request.evidenceSha256 ||
      !/^ROUTING-ONLY(?:-SNAPSHOT)?@[a-f0-9]{64}$/.test(
        request.acceptedCandidate,
      )
    )
      throw new Error("Invalid routing bootstrap request");
  } else if (request.target === "test") {
    if (
      request.expectedState === "legacy-v0.4.4" ||
      !["ISOLATED-CONTEXT", firstRolloutContext].includes(
        request.acceptedCandidate,
      ) ||
      (request.acceptedCandidate === firstRolloutContext &&
        request.expectedState !== firstRolloutReceipt) ||
      acceptedPrs.length ||
      request.evidenceSha256
    )
      throw new Error("Invalid test request");
  } else {
    if (
      request.operation !== "deploy" ||
      request.expectedState === "legacy-v0.4.4" ||
      request.acceptedCandidate !== request.tag + "@" + request.sha ||
      !acceptedPrs.length ||
      !digest.test(request.evidenceSha256)
    )
      throw new Error("Invalid production acceptance request");
  }
  return { ...request, acceptedPrs };
}

export function authorizeComment(event, current) {
  if (
    event.action !== "created" ||
    !event.issue?.pull_request ||
    !number(event.issue.number) ||
    !number(event.comment?.id) ||
    event.repository?.full_name !== repository ||
    !sameLogin(event.sender?.login) ||
    !sameLogin(event.comment.user?.login) ||
    event.comment.user?.type !== "User" ||
    event.comment.author_association !== "OWNER"
  )
    throw new Error("Not an owner-authenticated created PR comment");
  if (
    !current ||
    current.id !== event.comment.id ||
    !sameLogin(current.user?.login) ||
    current.user?.type !== "User" ||
    current.author_association !== "OWNER" ||
    current.issue_url !== apiBase + "/issues/" + event.issue.number ||
    current.body !== event.comment.body ||
    current.created_at !== event.comment.created_at ||
    current.updated_at !== current.created_at
  )
    throw new Error("Release request changed or disappeared");
}
const git = (...args) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
async function github(path, method = "GET", body) {
  const token = process.env.GH_TOKEN;
  if (!token) throw new Error("Missing job-scoped GitHub token");
  const response = await fetch(apiBase + path, {
    method,
    redirect: "error",
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error(
      "GitHub release verification failed (" +
        response.status +
        ") for " +
        path,
    );
  return response.json();
}

// The API can omit workflow-run/check-suite pull_requests associations even
// for same-repository PRs. Check's run-name explicitly binds the real event
// number, target ref and head SHA. When associations exist corroborate them.
// A legacy/unbound PR run is not sufficient for the new routine policy.
function boundPullRequest(run, sha) {
  const title = /^Check PR #([1-9][0-9]*) into ([^ ]+) @ ([a-f0-9]{40})$/.exec(
    run.display_title ?? "",
  );
  if (!title) throw new Error("Check has no unambiguous PR event binding");
  const associations = Array.isArray(run.pull_requests)
    ? run.pull_requests
    : [];
  const n = Number(title[1]),
    base = title[2];
  if (
    !number(n) ||
    title[3] !== sha ||
    (associations.length &&
      !associations.some(
        (p) => p.number === n && p.base?.ref === base && p.head?.sha === sha,
      ))
  )
    throw new Error("Check event binding conflicts with PR association");
  return { number: n, base };
}
export async function verifyCheck(sha, event, get = github, prNumber) {
  if (
    !shaPattern.test(sha) ||
    !["push", "pull_request"].includes(event) ||
    (event === "pull_request" && !number(prNumber))
  )
    throw new Error("Invalid check reference");
  const { workflow_runs: runs } = await get(
    "/actions/runs?head_sha=" + sha + "&event=" + event + "&per_page=100",
  );
  const relevant = runs?.filter(
    (r) =>
      r.path === ".github/workflows/check.yml" &&
      r.event === event &&
      r.head_sha === sha &&
      r.head_repository?.full_name === repository &&
      (event !== "push" || r.head_branch === "main"),
  );
  // GitHub returns newest runs first. Exclude another PR sharing this SHA,
  // then require the latest actual PR (not an older successful rerun).
  const matching =
    event === "pull_request"
      ? relevant?.filter((run) => {
          const bound = boundPullRequest(run, sha);
          return bound.number === prNumber && bound.base === "main";
        })
      : relevant;
  const latest = matching?.[0];
  if (
    !latest ||
    latest.status !== "completed" ||
    latest.conclusion !== "success"
  )
    throw new Error("Latest exact-head check is not successful for " + sha);
  return latest.id;
}
async function mergedPr(numberId, get) {
  if (!number(numberId)) throw new Error("Invalid PR number");
  const pr = await get("/pulls/" + numberId);
  if (
    !pr.merged ||
    pr.number !== numberId ||
    pr.base?.ref !== "main" ||
    pr.base.repo?.full_name !== repository ||
    pr.head?.repo?.full_name !== repository ||
    !shaPattern.test(pr.merge_commit_sha) ||
    !shaPattern.test(pr.head.sha)
  )
    throw new Error("PR is not a trusted merged main PR");
  await verifyCheck(pr.head.sha, "pull_request", get, pr.number);
  return pr;
}

// Walk the exact first-parent merge chain from deployed stable to candidate.
// No direct main commit, squash, rebase or foreign/unverified PR may be silently
// omitted from the acceptance scope.
export async function includedPullRequests(
  productionSha,
  revision,
  { runGit = git, get = github } = {},
) {
  if (!shaPattern.test(productionSha) || !shaPattern.test(revision))
    throw new Error("Invalid release ancestry");
  const commits = runGit(
    "rev-list",
    "--first-parent",
    "--reverse",
    productionSha + ".." + revision,
  )
    .split("\n")
    .filter(Boolean);
  if (!commits.length || commits.length > 1000)
    throw new Error("No included merge commits or release too large");
  const prs = [];
  let previous = productionSha;
  for (const merge of commits) {
    if (!shaPattern.test(merge)) throw new Error("Invalid merge commit");
    const parents = runGit("show", "-s", "--format=%P", merge).split(" ");
    if (
      parents.length !== 2 ||
      parents[0] !== previous ||
      !shaPattern.test(parents[1])
    )
      throw new Error(
        "Release contains an untracked or non-merge commit: " + merge,
      );
    const matches = (await get("/commits/" + merge + "/pulls")).filter(
      (p) =>
        p.merge_commit_sha === merge &&
        p.base?.ref === "main" &&
        number(p.number),
    );
    if (matches.length !== 1)
      throw new Error("Cannot identify one merged PR for " + merge);
    const pr = await mergedPr(matches[0].number, get);
    if (pr.merge_commit_sha !== merge || pr.head.sha !== parents[1])
      throw new Error("Merged PR does not match exact merge parents");
    prs.push(pr.number);
    previous = merge;
  }
  if (previous !== revision)
    throw new Error("Release history does not end at selected revision");
  return canonicalPrs(prs);
}
function remoteTag(tag, runGit = git) {
  const raw = "refs/tags/" + tag;
  const rows = runGit("ls-remote", "--tags", "origin", raw, raw + "^{}")
    .split("\n")
    .filter(Boolean)
    .map((line) => line.split("\t"));
  if (
    rows.some(
      ([sha, ref]) =>
        !shaPattern.test(sha) || ![raw, raw + "^{}"].includes(ref),
    )
  )
    throw new Error("Unexpected tag reference");
  return (
    rows.find(([, ref]) => ref === raw + "^{}")?.[0] ??
    rows.find(([, ref]) => ref === raw)?.[0] ??
    null
  );
}
// A version is an identity, not a deployment stage. Inspect the complete
// regular tag inventory (including peeled annotated tags), never use it to
// infer the deployed production version.
function assertUniqueVersionRevision(tag, sha, runGit = git) {
  const versions = new Map();
  for (const line of runGit("ls-remote", "--tags", "origin", "refs/tags/v*")
    .split("\n")
    .filter(Boolean)) {
    const [object, ref] = line.split("\t");
    if (!shaPattern.test(object) || !ref?.startsWith("refs/tags/v"))
      throw new Error("Unexpected version tag reference");
    const peeled = ref.endsWith("^{}");
    const name = ref.slice("refs/tags/".length, peeled ? -3 : undefined);
    if (!regularVersion.test(name)) continue; // historical RCs are not new identities
    const entry = versions.get(name) ?? {};
    const key = peeled ? "commit" : "object";
    if (entry[key]) throw new Error("Duplicate version tag reference");
    entry[key] = object;
    versions.set(name, entry);
  }
  for (const [name, entry] of versions) {
    if (!entry.object) throw new Error("Incomplete version tag reference");
    if (name !== tag && (entry.commit ?? entry.object) === sha)
      throw new Error("Revision already has regular version " + name);
  }
}
export async function verifyReleaseRequest(
  event,
  {
    runGit = git,
    get = github,
    readState = assertLiveState,
    cutover = verifyCutover,
  } = {},
) {
  if (!number(event.comment?.id)) throw new Error("Missing request comment");
  const current = await get("/issues/comments/" + event.comment.id);
  authorizeComment(event, current);
  const request = parseRequest(event.comment.body);
  const state = await readState(request.expectedState);
  await cutover(state, request);
  const { sha, tag, target, operation } = request;
  if (target !== "bootstrap" && !state)
    throw new Error("Routing bootstrap has not completed");
  if (runGit("rev-parse", "--verify", sha + "^{commit}") !== sha)
    throw new Error("Not the exact selected commit");
  runGit("merge-base", "--is-ancestor", sha, "origin/main");
  const tagged = remoteTag(tag, runGit);
  if (tagged !== null && tagged !== sha)
    throw new Error("Tag already identifies another revision; never move it");
  if (operation === "deploy" && tagged !== sha)
    throw new Error("Deploy requires a separately created exact tag");
  if (target !== "bootstrap") assertUniqueVersionRevision(tag, sha, runGit);
  await verifyCheck(sha, "push", get);
  if (
    target === "test" &&
    request.acceptedCandidate === firstRolloutContext &&
    state?.test !== null
  )
    throw new Error(
      "Existing-context decision is limited to the first rollout",
    );
  const existing = state?.[target];
  if (existing?.tag === tag && existing.sha === sha) {
    if (tagged !== sha)
      throw new Error(
        "Deployed tag is missing; reconcile, never recreate silently",
      );
    return {
      ...request,
      operation: "noop",
      requestId: event.comment.id,
      includedPrs: existing.includedPrs ?? [],
    };
  }
  // A new tested revision may extend, but not silently roll back, a retained candidate.
  // Correcting a candidate uses a descendant revision; deliberate rollback is
  // outside the routine release policy.
  if (target === "test" && state?.test)
    runGit("merge-base", "--is-ancestor", state.test.sha, sha);
  const anchor = await mergedPr(event.issue.number, get);
  runGit("merge-base", "--is-ancestor", anchor.merge_commit_sha, "origin/main");
  const includedPrs =
    target === "bootstrap"
      ? []
      : await includedPullRequests(state?.prod.sha ?? baseline.sha, sha, {
          runGit,
          get,
        });
  if (target !== "bootstrap" && !includedPrs.includes(anchor.number))
    throw new Error("Request must be anchored to an included merged PR");
  const verified = { ...request, includedPrs, requestId: event.comment.id };
  validateTransition(verified, state);
  return verified;
}
export async function createImmutableTag(
  request,
  { runGit = git, api = github } = {},
) {
  if (
    request.operation !== "tag" ||
    request.target !== "test" ||
    !shaPattern.test(request.sha) ||
    !regularVersion.test(request.tag) ||
    !number(request.requestId)
  )
    throw new Error("Not an explicit tag request");
  assertUniqueVersionRevision(request.tag, request.sha, runGit);
  const current = remoteTag(request.tag, runGit);
  if (current === request.sha) return false;
  if (current !== null)
    throw new Error("Tag already identifies another revision");
  const object = await api("/git/tags", "POST", {
    tag: request.tag,
    message:
      "Release " + request.tag + " (request comment " + request.requestId + ")",
    object: request.sha,
    type: "commit",
  });
  if (!shaPattern.test(object.sha))
    throw new Error("Invalid GitHub tag object");
  // Creating the ref is atomic; a conflict is reconciled, never overwritten.
  try {
    await api("/git/refs", "POST", {
      ref: "refs/tags/" + request.tag,
      sha: object.sha,
    });
  } catch (error) {
    if (remoteTag(request.tag, runGit) === request.sha) return false;
    throw error;
  }
  if (remoteTag(request.tag, runGit) !== request.sha)
    throw new Error("Could not verify exact remote tag");
  return true;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === new URL(import.meta.url).pathname
) {
  const event = JSON.parse(
    await readFile(process.env.GITHUB_EVENT_PATH, "utf8"),
  );
  const request = await verifyReleaseRequest(event);
  const command = process.argv[2];
  if (command === "verify") {
    if (process.env.GITHUB_OUTPUT)
      await appendFile(
        process.env.GITHUB_OUTPUT,
        "operation=" +
          request.operation +
          "\nrevision=" +
          request.sha +
          "\nrequest=" +
          JSON.stringify(request) +
          "\n",
      );
    console.log(
      "Verified explicit " +
        request.operation +
        " request for " +
        request.tag +
        " at " +
        request.sha,
    );
  } else if (command === "tag") {
    if (request.operation === "noop")
      console.log("Already deployed; no tag operation");
    else
      console.log(
        (await createImmutableTag(request))
          ? "Exact tag created; no deployment"
          : "Exact tag already exists; no deployment",
      );
  } else throw new Error("Unknown release control operation");
}
