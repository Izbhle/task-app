import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, writeFile, cp } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";

const site = "https://izbhle.github.io/task-app/";
import baseline from "./legacy-v0.4.4.json" with { type: "json" };
import legacyWindow from "./legacy-cutover-window.json" with { type: "json" };
const regularVersion = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
// Legacy RCs may only be read from already-published receipts.
const legacyCandidate =
  /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)-rc\.([1-9][0-9]*)$/;
const shaPattern = /^[a-f0-9]{40}$/;
const digest = (data) => createHash("sha256").update(data).digest("hex");
// Audit the one-time accepted historical rerun window in the pinned bootstrap
// receipt. Subsequent ordinary deployments preserve it; it never grants an
// exception after the expiry or on a changed historical inventory.
export const legacyCutoverMarker = {
  baselineSha: legacyWindow.baseline.sha,
  expiresAt: legacyWindow.expiresAt,
  snapshotSha256: digest(JSON.stringify(legacyWindow)),
};

// Separate, first-rollout-only context decision; not the historical rerun
// exception. Bind it to the actual verified bootstrap receipt, not any
// future stable state or already deployed candidate.
export const firstRolloutContext = "EXISTING-CONTEXT-FIRST-ROLLOUT";
export const firstRolloutReceipt =
  "f2960637da730770c15c22096afe0318896550cbc0527b3dbf8dfb369712961a";

const safePath = (path) =>
  /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*(?:\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*)*$/.test(
    path,
  ) &&
  !path.split("/").some((part) => part === "." || part === "..") &&
  !path.startsWith("test/") &&
  path !== "test" &&
  path !== "deployment.json" &&
  !path.toLowerCase().endsWith(".map");

function versionTuple(tag) {
  const match = regularVersion.exec(tag) || legacyCandidate.exec(tag);
  if (!match) throw new Error("Invalid tag");
  return match.slice(1).map((value) => BigInt(value));
}
function compare(left, right) {
  const a = versionTuple(left),
    b = versionTuple(right);
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  // Release candidates precede their corresponding stable release.
  return Math.sign(b.length - a.length);
}
// The public receipt contains only PR numbers and an opaque digest of the
// Tester's private evidence ledger, not the underlying hardware or user data.
export function canonicalPrs(value, allowEmpty = false) {
  if (
    !Array.isArray(value) ||
    (!allowEmpty && !value.length) ||
    value.length > 1000 ||
    value.some((n) => !Number.isSafeInteger(n) || n < 1) ||
    new Set(value).size !== value.length
  )
    throw new Error("Invalid PR coverage");
  return [...value].sort((a, b) => a - b);
}
const samePrs = (left, right) =>
  JSON.stringify(canonicalPrs(left)) === JSON.stringify(canonicalPrs(right));
const evidenceHash = /^[a-f0-9]{64}$/;
function validRequestId(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function validateRelease(record, environment) {
  if (
    !record ||
    !(
      regularVersion.test(record.tag) ||
      (environment === "test" && legacyCandidate.test(record.tag))
    ) ||
    !shaPattern.test(record.sha) ||
    record.routing !== "scoped-v1" ||
    (environment === "test" &&
      !["isolated", "existing-first-rollout"].includes(record.context)) ||
    !record.files ||
    typeof record.files !== "object" ||
    Array.isArray(record.files)
  )
    throw new Error("Invalid deployment receipt");
  if (!validRequestId(record.releaseRequest))
    throw new Error("Invalid release request reference");
  if (environment === "test") canonicalPrs(record.includedPrs);
  else if (record.bootstrap === true) {
    if (
      record.tag !== baseline.tag ||
      record.sha !== baseline.sha ||
      record.includedPrs ||
      record.acceptance
    )
      throw new Error("Invalid legacy bootstrap receipt");
  } else {
    const accepted = record.acceptance;
    if (
      !accepted ||
      accepted.candidateSha !== record.sha ||
      !(
        accepted.candidateTag === record.tag ||
        (legacyCandidate.test(accepted.candidateTag) &&
          accepted.candidateTag.split("-rc.")[0] === record.tag)
      ) ||
      !evidenceHash.test(accepted.evidenceSha256) ||
      !samePrs(record.includedPrs, accepted.prs)
    )
      throw new Error("Invalid acceptance receipt");
  }
  const entries = Object.entries(record.files);
  if (
    !entries.length ||
    entries.length > 2000 ||
    entries.some(
      ([path, hash]) => !safePath(path) || !/^[a-f0-9]{64}$/.test(hash),
    )
  )
    throw new Error("Invalid receipt file list");
  for (const required of ["index.html", "manifest.webmanifest", "sw.js"])
    if (!Object.hasOwn(record.files, required))
      throw new Error("Missing required release file");
  if (
    !entries.some(
      ([path]) => path.startsWith("assets/") && path.endsWith(".js"),
    )
  )
    throw new Error("Missing application bundle");
  return record;
}
function validateState(state) {
  if (!state || state.schema !== 1)
    throw new Error("Unknown deployment receipt schema");
  validateRelease(state.prod, "prod");
  if (state.test !== null) validateRelease(state.test, "test");
  return state;
}
async function inventory(root, dir = root) {
  const files = {};
  for (const entry of (await readdir(dir, { withFileTypes: true })).sort(
    (a, b) => a.name.localeCompare(b.name),
  )) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) Object.assign(files, await inventory(root, path));
    else if (entry.isFile()) {
      const file = path.slice(root.length + 1);
      if (!safePath(file)) throw new Error("Unexpected output path: " + file);
      files[file] = digest(await readFile(path));
    } else throw new Error("Not a regular output file: " + path);
  }
  return files;
}
async function fetchSite(path, allow404 = false) {
  const response = await fetch(
    site + path + "?deployment-verification=" + randomUUID(),
    {
      cache: "no-store",
      redirect: "error",
      headers: { "Cache-Control": "no-cache" },
      signal: AbortSignal.timeout(30000),
    },
  );
  if (allow404 && response.status === 404) return null;
  if (!response.ok)
    throw new Error(
      "Could not verify served file: " + path + " (" + response.status + ")",
    );
  return Buffer.from(await response.arrayBuffer());
}
async function restoreRelease(record, name, output, fetcher) {
  const prefix = name === "test" ? "test/" : "";
  for (const [file, hash] of Object.entries(record.files)) {
    const bytes = await fetcher(prefix + file);
    if (!bytes || digest(bytes) !== hash)
      throw new Error("Live file does not match receipt: " + prefix + file);
    const target = join(output, prefix, file);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, bytes);
  }
}
// Recheck actual live state and served files in the publishing job, after
// approval waits and immediately before the final deploy step.
export async function assertLiveState(expectedState, fetcher = fetchSite) {
  const bytes = await fetcher("deployment.json", true);
  if (expectedState !== (bytes ? digest(bytes) : "legacy-v0.4.4"))
    throw new Error("Live deployment changed before publication");
  const state = bytes
    ? validateState(JSON.parse(bytes.toString("utf8")))
    : null;
  const records = state ?? { prod: baseline, test: null };
  for (const [environment, record] of [
    ["prod", records.prod],
    ["test", records.test],
  ]) {
    if (!record) continue;
    for (const [file, hash] of Object.entries(record.files)) {
      const current = await fetcher(
        (environment === "test" ? "test/" : "") + file,
      );
      if (!current || digest(current) !== hash)
        throw new Error(
          "Live output changed before publication: " + environment + "/" + file,
        );
    }
  }
  return state;
}

function verifyApplicationAssets(candidateRecord, productionRecord) {
  const files = (record) =>
    Object.fromEntries(
      Object.entries(record.files)
        .filter(([file]) => file.startsWith("assets/"))
        .sort(([a], [b]) => a.localeCompare(b)),
    );
  if (
    JSON.stringify(files(candidateRecord)) !==
    JSON.stringify(files(productionRecord))
  )
    throw new Error("Promotion would change accepted application assets");
}

// The *only* historical source accepted by bootstrap. The old worker intercepted
// all nested navigation and broad cache cleanup could delete candidate caches.
export function patchLegacyWorker(text) {
  const old = String.raw`allowlist:[/^\/task-app\//]`;
  const replacement = String.raw`allowlist:[/^\/task-app\/(?:index\.html)?(?:\?.*)?$/]`;
  const cleanups = text.match(/[A-Za-z_$][\w$]*\.cleanupOutdatedCaches\(\),/g);
  if (text.split(old).length !== 2 || cleanups?.length !== 1)
    throw new Error("Unrecognized legacy worker; no bootstrap performed");
  return text.replace(old, replacement).replace(cleanups[0], "");
}

// Shared transition checks for the request, tag and deployment boundaries.
// The Tester attests private case evidence; the public list must cover the
// exact independently resolved included PRs. Automated checks still run.
export function validateTransition(
  {
    target,
    tag,
    sha,
    acceptedCandidate,
    expectedState,
    includedPrs,
    acceptedPrs,
    evidenceSha256,
    requestId,
  },
  state,
  legacyReceipt = baseline,
) {
  if (
    !["bootstrap", "test", "prod"].includes(target) ||
    !shaPattern.test(sha) ||
    !regularVersion.test(tag) ||
    !validRequestId(requestId)
  )
    throw new Error("Invalid target, tag, SHA or request");
  const covered = canonicalPrs(includedPrs, target === "bootstrap");
  const accepted = canonicalPrs(acceptedPrs, true);
  if (target === "bootstrap") {
    const rebuiltApproval = "ROUTING-ONLY@" + legacyReceipt.patchedWorker;
    const snapshotApproval =
      "ROUTING-ONLY-SNAPSHOT@" + legacyReceipt.patchedWorker;
    if (
      state ||
      tag !== legacyReceipt.tag ||
      sha !== legacyReceipt.sha ||
      covered.length ||
      accepted.length ||
      evidenceSha256 ||
      ![rebuiltApproval, snapshotApproval].includes(acceptedCandidate)
    )
      throw new Error(
        "Bootstrap requires explicit approval of the exact legacy worker patch",
      );
    return "deploy";
  }
  if (!state)
    throw new Error(
      "Routing bootstrap has not completed; no candidate may be published",
    );
  if (
    target === "test" &&
    acceptedCandidate === firstRolloutContext &&
    (expectedState !== firstRolloutReceipt ||
      state.test !== null ||
      state.prod.bootstrap !== true ||
      state.prod.tag !== baseline.tag ||
      state.prod.sha !== baseline.sha)
  )
    throw new Error(
      "Existing-context decision is limited to the first rollout",
    );
  const previous = state[target];
  if (previous?.tag === tag && previous.sha === sha) return "noop";
  if (target === "test") {
    if (
      !["ISOLATED-CONTEXT", firstRolloutContext].includes(acceptedCandidate) ||
      accepted.length ||
      evidenceSha256
    )
      throw new Error(
        "Candidate release requires a confirmed permitted client context",
      );
    if (
      compare(tag, state.prod.tag) <= 0 ||
      (state.test &&
        (compare(tag, state.test.tag) <= 0 || state.test.sha === sha))
    )
      throw new Error("Stale candidate");
    if (
      state.test &&
      state.test.sha !== state.prod.sha &&
      canonicalPrs(state.test.includedPrs).some((n) => !covered.includes(n))
    )
      throw new Error("New candidate omits previously included PRs");
  } else {
    if (
      !state.test ||
      state.test.sha !== sha ||
      state.test.tag !== tag ||
      acceptedCandidate !== state.test.tag + "@" + sha ||
      compare(tag, state.prod.tag) <= 0 ||
      !evidenceHash.test(evidenceSha256) ||
      !samePrs(covered, state.test.includedPrs) ||
      !samePrs(covered, accepted)
    )
      throw new Error(
        "Production requires newer exact candidate and passing coverage of every included PR",
      );
  }
  return "deploy";
}

// Compose complete Pages site. No command in this module deploys or tags.
// Expected receipt digest is an optimistic lock against stale/replayed requests.
export async function composeSite({
  target,
  tag,
  sha,
  expectedState,
  acceptedCandidate,
  includedPrs,
  acceptedPrs,
  evidenceSha256,
  requestId,
  source,
  output,
  fetcher = fetchSite,
  legacyReceipt = baseline,
}) {
  const bytes = await fetcher("deployment.json", true);
  const state = bytes
    ? validateState(JSON.parse(bytes.toString("utf8")))
    : null;
  if (expectedState !== (bytes ? digest(bytes) : "legacy-v0.4.4"))
    throw new Error(
      "Deployment state changed; request fresh release operation",
    );
  const decision = validateTransition(
    {
      target,
      tag,
      sha,
      acceptedCandidate,
      expectedState,
      includedPrs,
      acceptedPrs,
      evidenceSha256,
      requestId,
    },
    state,
    legacyReceipt,
  );
  if (decision === "noop") return false;
  if (target === "bootstrap") {
    const rebuiltApproval = "ROUTING-ONLY@" + legacyReceipt.patchedWorker;
    const files = legacyReceipt.files;
    validateRelease(
      {
        tag,
        sha,
        routing: "scoped-v1",
        bootstrap: true,
        releaseRequest: requestId,
        files,
      },
      "prod",
    );
    if (acceptedCandidate === rebuiltApproval) {
      const rebuilt = await inventory(source);
      if (
        JSON.stringify(Object.entries(rebuilt).sort()) !==
        JSON.stringify(Object.entries(files).sort())
      )
        throw new Error(
          "Legacy rebuild differs from pinned live artifact; request separate snapshot bootstrap approval",
        );
    }
    await mkdir(output);
    // Always reconstruct from the pinned live bytes; never re-publish an
    // unverified rebuild. The separately approved snapshot fallback works even
    // if the historical toolchain is unavailable.
    await restoreRelease({ files }, "prod", output, fetcher);
    const worker = join(output, "sw.js");
    await writeFile(worker, patchLegacyWorker(await readFile(worker, "utf8")));
    const patchedFiles = await inventory(output);
    const changed = Object.keys(files).filter(
      (file) => files[file] !== patchedFiles[file],
    );
    if (
      changed.length !== 1 ||
      changed[0] !== "sw.js" ||
      patchedFiles["sw.js"] !== legacyReceipt.patchedWorker
    )
      throw new Error("Bootstrap may change only the approved routing worker");
    await writeFile(
      join(output, "deployment.json"),
      JSON.stringify(
        {
          schema: 1,
          cutover: legacyCutoverMarker,
          prod: {
            tag,
            sha,
            routing: "scoped-v1",
            bootstrap: true,
            releaseRequest: requestId,
            files: patchedFiles,
          },
          test: null,
        },
        null,
        2,
      ) + "\n",
    );
    return true;
  }
  const next = validateRelease(
    {
      tag,
      sha,
      routing: "scoped-v1",
      releaseRequest: requestId,
      includedPrs: canonicalPrs(includedPrs),
      ...(target === "test"
        ? {
            context:
              acceptedCandidate === firstRolloutContext
                ? "existing-first-rollout"
                : "isolated",
          }
        : {
            acceptance: {
              candidateTag: state.test.tag,
              candidateSha: sha,
              prs: canonicalPrs(acceptedPrs),
              evidenceSha256,
            },
          }),
      files: await inventory(source),
    },
    target,
  );
  await mkdir(output);
  if (target === "test") {
    await restoreRelease(state.prod, "prod", output, fetcher);
    await cp(source, join(output, "test"), {
      recursive: true,
      errorOnExist: true,
    });
  } else {
    verifyApplicationAssets(state.test, next);
    await cp(source, output, { recursive: true, errorOnExist: true });
    await restoreRelease(state.test, "test", output, fetcher);
  }
  const result = { ...state, [target]: next };
  await writeFile(
    join(output, "deployment.json"),
    JSON.stringify(result, null, 2) + "\n",
  );
  return true;
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === new URL(import.meta.url).pathname
) {
  const [request, source, output] = process.argv.slice(2);
  if (!request || !source || !output)
    throw new Error("Missing deployment inputs");
  const deploy = await composeSite({
    ...JSON.parse(request),
    source: resolve(source),
    output: resolve(output),
  });
  if (process.env.GITHUB_OUTPUT) {
    const { appendFile } = await import("node:fs/promises");
    await appendFile(process.env.GITHUB_OUTPUT, "deploy=" + deploy + "\n");
  }
  console.log(
    deploy
      ? "Verified complete Pages artifact composed"
      : "Already deployed; no publication",
  );
}
