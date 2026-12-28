# 0006 · Publish checked main builds to Pages

Accepted · 2026-12-28. Supersedes the manual release policy in [0004](0004-delivery.md).

## Context

Feature branches and PRs now separate unfinished changes from main. The owner wants the public app to track main automatically.

## Decision

Run the existing checks on PRs and pushes to main. Serialize main runs. After the browser tests, upload the tested dist directory for main runs. Compare the tested SHA with the current main ref immediately before deploying. Skip publication if the branch has moved. Keep manual runs on main for retries. Only the deployment job receives Pages and OIDC write permissions.

## Alternatives and consequences

Manual releases can leave Pages behind main. Publishing directly from a branch would bypass the tested Vite build. A merge now authorizes publication. Failed checks leave the last release in place. Users with an installed PWA may need to close all open app windows and reopen online to activate the updated service worker. Review data migrations before merging because reverting code cannot undo a local database upgrade.
