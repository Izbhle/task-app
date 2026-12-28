# 2026-12-28 · 03 · Keep Pages on main

This proposal stopped before merge or deployment. The owner selected [tagged releases](2026-12-28-04-tagged-pages.md) instead.

## Starting point

Branch ci/publish-verified-main from 01f16aa after [PR #1](https://github.com/Izbhle/task-app/pull/1). The owner wants Pages to follow main. This affects release verification under T18.

## What changed

- .github/workflows/check.yml now publishes checked pushes to main. It serializes main runs, checks the current branch tip before deployment and keeps manual retries. Both Pages actions use v5. PRs run checks without publication.
- AGENTS.md, README.md, ADR 0004 and the draft of ADR 0006 record the new policy. No runtime or storage changes in this branch. Publishing main includes the v2 migration from PR #1.

## Verification

The [main checks for 01f16aa](https://github.com/Izbhle/task-app/actions/runs/52334144620) passed under the old manual policy. On Linux, parsed the workflow and ran the release guard with Bash against the GitHub main ref. The current SHA enabled deployment and the previous feature SHA skipped it. The PR should skip Pages. The first push after merge must pass npm run check and npm run e2e before the automatic publication can be verified.

## Next session

Check the latest successful Pages deployment against main and verify an online update followed by an offline restart on an installed iPhone. Export a backup first. Old app windows can keep the earlier worker active.
