# 2026-12-28 · 04 · Release by version tag

## Starting point

On ci/publish-verified-main at 12ea37c, the owner replaced the unmerged automatic main deployment proposal with tag-based releases. T18 covers update and offline verification.

## What changed

- .github/workflows/release-tag.yml signals new numeric version tags. .github/workflows/check.yml verifies the tag against main and checks the exact tagged revision before publication. PRs and main pushes only run checks.
- Updated AGENTS.md, README.md, [ADR 0006](../adr/0006-tagged-pages.md) and the earlier proposal record. No application or data changes.
- The GitHub integration could read the main-only environment policy but could not add a tag rule. The workflow runs deployment from main and preserves the existing policy.

## Verification

On Linux with Node 24, npm run check passed formatting, lint, 33 Vitest cases, type checks and the production build. actionlint checked both workflows. Ran the Bash guard against a temporary Git repository. It accepted annotated and lightweight tags in main history, including an older commit. It rejected a mismatched commit, missing tag, malformed version, prerelease and unmerged commit. No repository tag or public release was created.

## Next session

For the first authorized release, back up v1 data, push a fresh version tag on a merged commit containing both workflows and verify both Actions runs. Confirm the served app matches the tagged build. Check the installed iPhone update, v2 migration and offline restart. Tag-triggered publication remains untested on GitHub until that release.
