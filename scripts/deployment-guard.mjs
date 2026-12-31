import { legacyCutoverMarker } from "./deploy-site.mjs";
import legacyWindow from "./legacy-cutover-window.json" with { type: "json" };
import baseline from "./legacy-v0.4.4.json" with { type: "json" };

const repository = "Izbhle/task-app";
const api = "https://api.github.com/repos/" + repository;
const days30 = 30 * 86400000;
const fields = [
  "id",
  "workflow_id",
  "path",
  "event",
  "created_at",
  "updated_at",
  "run_attempt",
  "status",
  "conclusion",
  "head_sha",
  "head_branch",
];

function completed(runs) {
  return (
    Array.isArray(runs) &&
    runs.every(
      (run) =>
        run.status === "completed" &&
        run.conclusion !== null &&
        typeof run.conclusion === "string" &&
        run.conclusion.length > 0 &&
        Number.isFinite(Date.parse(run.created_at)) &&
        Number.isSafeInteger(run.id) &&
        run.id > 0,
    )
  );
}
// Ordinary release guard after the historical rerun window. A job started near
// expiry can still be active, so expiry alone is not sufficient.
export function historicalRunsExpired(runs, now) {
  return (
    Number.isFinite(now) &&
    completed(runs) &&
    runs.every((run) => now - Date.parse(run.created_at) > days30)
  );
}
function exactSnapshot(runs, expected) {
  if (!completed(runs)) return false;
  const project = (rows) =>
    rows
      .map((row) => Object.fromEntries(fields.map((key) => [key, row[key]])))
      .sort((a, b) => a.id - b.id);
  return JSON.stringify(project(runs)) === JSON.stringify(project(expected));
}
function exactMarker(marker) {
  return (
    marker &&
    Object.keys(marker).length === Object.keys(legacyCutoverMarker).length &&
    Object.entries(legacyCutoverMarker).every(
      ([key, value]) => marker[key] === value,
    )
  );
}
// Owner accepted residual deliberate legacy replay risk *once*, on this
// observed inventory and pinned v0.4.4 baseline, until the existing rerun
// window expires. A different/replayed/in-flight legacy run invalidates it.
// The marker proves continuation of the exact first bootstrap, not consent
// for another cutover or any exemption from the normal release/CI checks.
export function boundedCutoverAllowed(
  deployRuns,
  tagRuns,
  state,
  request,
  now,
) {
  const expires = Date.parse(legacyWindow.expiresAt);
  const notBefore = Date.parse(legacyWindow.notBefore);
  if (
    !Number.isFinite(now) ||
    !Number.isFinite(expires) ||
    !Number.isFinite(notBefore) ||
    now < notBefore ||
    now > expires ||
    legacyWindow.repository !== repository ||
    legacyWindow.baseline.tag !== baseline.tag ||
    legacyWindow.baseline.sha !== baseline.sha ||
    !exactSnapshot(deployRuns, legacyWindow.deployRuns) ||
    !exactSnapshot(tagRuns, legacyWindow.tagRuns)
  )
    return false;
  const latest = deployRuns.reduce((a, b) =>
    Date.parse(a.created_at) > Date.parse(b.created_at) ? a : b,
  );
  if (
    latest.id !== legacyWindow.baseline.deployRun ||
    latest.head_sha !== baseline.sha ||
    Date.parse(latest.created_at) + days30 !== expires
  )
    return false;
  if (state === null)
    return (
      request?.operation === "deploy" &&
      request.target === "bootstrap" &&
      request.tag === baseline.tag &&
      request.sha === baseline.sha &&
      request.expectedState === "legacy-v0.4.4" &&
      [
        "ROUTING-ONLY@" + baseline.patchedWorker,
        "ROUTING-ONLY-SNAPSHOT@" + baseline.patchedWorker,
      ].includes(request.acceptedCandidate)
    );
  return Boolean(
    exactMarker(state.cutover) &&
    ["tag", "deploy"].includes(request?.operation) &&
    ["test", "prod"].includes(request?.target),
  );
}

// Use the existing read-scoped job token. Never send it to a caller-selected
// host, arbitrary API path or redirect, and never print a response body.
export async function readHistoricalRunsPage(
  path,
  { fetcher = fetch, token = process.env.GH_TOKEN } = {},
) {
  if (
    typeof path !== "string" ||
    /\s/.test(path) ||
    !/^\/actions\/runs\?event=(workflow_run|push)&per_page=100&page=([1-9]|10)$/.test(
      path,
    )
  )
    throw new Error("Invalid historical release inventory endpoint");
  if (typeof token !== "string" || !token || /\s/.test(token))
    throw new Error(
      "Missing or invalid job-scoped GitHub token for historical inventory",
    );
  let response;
  try {
    response = await fetcher(api + path, {
      method: "GET",
      cache: "no-store",
      redirect: "error",
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error("Cannot reach historical release inventory");
  }
  if (!response.ok) {
    // Limit diagnostics to HTTP status and allowlisted numeric rate metadata.
    // These describe the response without guessing its cause or exposing body,
    // arbitrary header contents, credentials or other internal request data.
    const fields = ["x-ratelimit-remaining", "retry-after"]
      .map((name) => [name, response.headers?.get(name)])
      .filter(
        ([, value]) => typeof value === "string" && /^[0-9]{1,12}$/.test(value),
      )
      .map(([name, value]) => name + "=" + value);
    throw new Error(
      "Cannot verify historical release runs: " +
        response.status +
        (fields.length ? " (" + fields.join(", ") + ")" : ""),
    );
  }
  try {
    return await response.json();
  } catch {
    throw new Error("Invalid historical release inventory response");
  }
}
async function completeRuns(event, read) {
  const runs = [];
  let total;
  for (let page = 1; page <= 10; page++) {
    const result = await read(
      "/actions/runs?event=" + event + "&per_page=100&page=" + page,
    );
    if (
      !Array.isArray(result.workflow_runs) ||
      !Number.isSafeInteger(result.total_count) ||
      result.total_count < 0 ||
      (total !== undefined && total !== result.total_count)
    )
      throw new Error("Cannot verify complete historical workflow inventory");
    total = result.total_count;
    runs.push(...result.workflow_runs);
    if (
      runs.length === total &&
      new Set(runs.map((run) => run.id)).size === total
    )
      return runs;
    if (runs.length >= total || !result.workflow_runs.length) break;
  }
  throw new Error("Incomplete historical workflow inventory");
}
export async function verifyCutover(
  state,
  request,
  { read = readHistoricalRunsPage, now = Date.now() } = {},
) {
  // The caller has already checked every served byte of the expected baseline
  // or deployment receipt. Re-read all historical publish-capable runs now.
  const deployRuns = await completeRuns("workflow_run", read);
  // Before the pinned date, missing/deleted runs cannot masquerade as an
  // expired history. After actual cutover and verified expiry, a legacy tag
  // announcement has no deployment receiver on the new default branch.
  const expired =
    now > Date.parse(legacyWindow.expiresAt) &&
    historicalRunsExpired(deployRuns, now);
  if (expired && state !== null) return;
  // Initial bootstrap must also ensure no historical tag-announcement job is
  // in flight. During the bounded exception compare the entire pinned history.
  const tagRuns = (await completeRuns("push", read)).filter(
    (run) =>
      run.path === ".github/workflows/release-tag.yml" ||
      run.workflow_id === 471801122,
  );
  if (expired && historicalRunsExpired(tagRuns, now)) {
    // Initial transition remains tied to the observed history, even if delayed
    // beyond expiry. Unexpected legacy activity requires reconciliation; an
    // already cut-over receipt can use the normal expired-history rule above.
    if (
      !exactSnapshot(deployRuns, legacyWindow.deployRuns) ||
      !exactSnapshot(tagRuns, legacyWindow.tagRuns)
    )
      throw new Error(
        "Initial cutover history changed; reconcile the pinned baseline.",
      );
    return;
  }
  if (boundedCutoverAllowed(deployRuns, tagRuns, state, request, now)) {
    console.log(
      "Verified bounded legacy cutover window: no legacy activity; deliberate rerun risk remains until " +
        legacyWindow.expiresAt,
    );
    return;
  }
  throw new Error(
    "Historical cutover inventory, expiry or pinned baseline changed; stop and reconcile. No old workflow reruns or permanent exception.",
  );
}
