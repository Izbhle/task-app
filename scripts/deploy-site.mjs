import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, writeFile, cp } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";

const site = "https://izbhle.github.io/task-app/";
import baseline from "./legacy-v0.4.4.json" with { type: "json" };
const stable = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const candidate =
  /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)-rc\.([1-9][0-9]*)$/;
const shaPattern = /^[a-f0-9]{40}$/;
const digest = (data) => createHash("sha256").update(data).digest("hex");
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
  const match = stable.exec(tag) || candidate.exec(tag);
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
function validateRelease(record, environment) {
  if (
    !record ||
    !(environment === "prod" ? stable : candidate).test(record.tag) ||
    !shaPattern.test(record.sha) ||
    record.routing !== "scoped-v1" ||
    (environment === "test" && record.context !== "isolated") ||
    !record.files ||
    typeof record.files !== "object" ||
    Array.isArray(record.files)
  )
    throw new Error("Invalid deployment receipt");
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
    : { prod: baseline, test: null };
  for (const [environment, record] of [
    ["prod", state.prod],
    ["test", state.test],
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

// Compose complete Pages site. No command in this module deploys or tags.
// Expected receipt digest is an optimistic lock against stale/replayed requests.
export async function composeSite({
  target,
  tag,
  sha,
  expectedState,
  acceptedCandidate,
  source,
  output,
  fetcher = fetchSite,
  legacyReceipt = baseline,
}) {
  if (
    !["bootstrap", "test", "prod"].includes(target) ||
    !shaPattern.test(sha) ||
    !(target === "test" ? candidate : stable).test(tag)
  )
    throw new Error("Invalid target, tag or SHA");
  const bytes = await fetcher("deployment.json", true);
  const state = bytes
    ? validateState(JSON.parse(bytes.toString("utf8")))
    : null;
  if (expectedState !== (bytes ? digest(bytes) : "legacy-v0.4.4"))
    throw new Error("Deployment state changed; request fresh approval");
  if (target === "bootstrap") {
    const rebuiltApproval = "ROUTING-ONLY@" + legacyReceipt.patchedWorker;
    const snapshotApproval =
      "ROUTING-ONLY-SNAPSHOT@" + legacyReceipt.patchedWorker;
    if (
      state ||
      tag !== legacyReceipt.tag ||
      sha !== legacyReceipt.sha ||
      ![rebuiltApproval, snapshotApproval].includes(acceptedCandidate)
    )
      throw new Error(
        "Bootstrap requires explicit approval of the exact legacy worker patch",
      );
    const files = legacyReceipt.files;
    validateRelease({ tag, sha, routing: "scoped-v1", files }, "prod");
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
          prod: {
            tag,
            sha,
            routing: "scoped-v1",
            bootstrap: true,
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
  if (!state)
    throw new Error(
      "Routing bootstrap has not completed; no candidate may be published",
    );
  const previous = state[target];
  if (previous?.tag === tag && previous.sha === sha) {
    // An identical request must not publish again.
    return false;
  }
  if (target === "test") {
    if (acceptedCandidate !== "ISOLATED-CONTEXT")
      throw new Error(
        "Candidate release requires explicit isolated-client rollout acknowledgement",
      );
    if (
      compare(tag, state.prod.tag) <= 0 ||
      (state.test && compare(tag, state.test.tag) <= 0)
    )
      throw new Error("Stale candidate");
  } else {
    if (
      !state.test ||
      state.test.sha !== sha ||
      state.test.tag.split("-rc.")[0] !== tag ||
      acceptedCandidate !== state.test.tag + "@" + sha ||
      compare(tag, state.prod.tag) <= 0
    )
      throw new Error(
        "Production requires exact accepted candidate and a newer stable tag",
      );
  }
  const next = validateRelease(
    {
      tag,
      sha,
      routing: "scoped-v1",
      ...(target === "test" ? { context: "isolated" } : {}),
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
  const [target, tag, sha, expectedState, acceptedCandidate, source, output] =
    process.argv.slice(2);
  if (!output) throw new Error("Missing deployment inputs");
  const deploy = await composeSite({
    target,
    tag,
    sha,
    expectedState,
    acceptedCandidate,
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
