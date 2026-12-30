import { resolve } from "node:path";
import { assertLiveState } from "./deploy-site.mjs";
const api = "https://api.github.com/repos/Izbhle/task-app";
const owner = "Izbhle";

// Historical successful workflow_run jobs can be replayed using the original
// workflow revision for 30 days. New source code cannot revoke that privilege.
export function cutoverAllowed(runs, environment, now) {
  if (
    !Array.isArray(runs) ||
    runs.some((run) => !Number.isFinite(Date.parse(run.created_at)))
  )
    return false;
  const recent = runs.some(
    (run) => now - Date.parse(run.created_at) <= 30 * 86400000,
  );
  if (!recent) return true;
  const rule = environment?.protection_rules?.find(
    (rule) => rule.type === "required_reviewers",
  );
  return (
    environment?.can_admins_bypass === false &&
    rule?.prevent_self_review === false &&
    rule.reviewers?.length === 1 &&
    rule.reviewers[0].type === "User" &&
    rule.reviewers[0].reviewer?.login?.toLowerCase() === owner.toLowerCase()
  );
}
async function get(path) {
  const response = await fetch(api + path, {
    cache: "no-store",
    headers: { "X-GitHub-Api-Version": "2022-11-28" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok)
    throw new Error("Cannot verify release protection: " + response.status);
  return response.json();
}
export async function verifyCutover() {
  const result = await get("/actions/runs?event=workflow_run&per_page=1");
  if (
    !Array.isArray(result.workflow_runs) ||
    (result.total_count > 0 && !result.workflow_runs.length)
  )
    throw new Error("Cannot verify historical workflow runs");
  const recent = result.workflow_runs.some(
    (run) => Date.now() - Date.parse(run.created_at) <= 30 * 86400000,
  );
  const environment = recent ? await get("/environments/github-pages") : null;
  if (!cutoverAllowed(result.workflow_runs, environment, Date.now()))
    throw new Error(
      "Historical release reruns are still possible. The owner must separately approve and configure sole-owner required review with admin bypass disabled, or wait until the historical rerun window has expired. Do not cut over silently.",
    );
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === new URL(import.meta.url).pathname
) {
  await verifyCutover();
  if (process.argv[2]) await assertLiveState(process.argv[2]);
  console.log(
    "Historical release protection and requested live state verified",
  );
}
