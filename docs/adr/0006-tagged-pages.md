# 0006 · Release GitHub Pages from version tags

Accepted · 2026-12-28. Supersedes the manual release policy in [0004](0004-delivery.md).

## Context

The owner wants to choose which tested version goes live. GitHub restricts deployments to the main branch in the github-pages environment. Keep that protection in place.

## Decision

A new tag matching vMAJOR.MINOR.PATCH starts Release tag. Its run title carries the tag name. A successful push run triggers Check and release on the default branch via workflow_run. Main pushes and PRs also run checks, with publication disabled.

The trusted workflow checks out the triggering commit with full history. Before running application code it verifies the source repository, tag format, resolved commit and membership in main. It builds and tests that revision itself and deploys its dist directory. The tag workflow has no repository permissions and supplies no artifacts. Only the deployment job receives Pages and OIDC write permissions.

After verification the check job exports the tag as `VITE_APP_VERSION`. Vite bundles it into the app so Settings identifies the running version offline, including while a worker update is waiting. Builds without a verified tag use the development label.

## Alternatives and consequences

Publishing every merge would couple review and release. A direct tag deployment would require changing the environment policy. Using two workflows keeps the existing policy and makes the chosen tag explicit. The deployment runs on main, so use the triggering tag run to identify the app revision. A tagged commit needs to include the tag workflow. Push one new tag per release and avoid overlapping releases. Reverting code cannot undo a local database upgrade.
