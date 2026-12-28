# 0004 · Checked main branch and explicit Pages release

Accepted · 2026-12-27. The manual release policy was superseded by [0006](0006-automatic-pages.md).

## Context

The initial scaffold goes directly onto main. Once the app settles, development will use feature branches and pull requests. Code review and release are separate decisions.

## Decision

Keep one application and one lockfile. Run formatting, lint, Vitest, strict TypeScript, the production build and Playwright on pull requests and main. Only a manual run on main may upload the verified dist directory and deploy it using GitHub Pages. Grant Pages and OIDC write permissions only to the deploy job. Keep Vite, the manifest and the service worker on the project path /task-app/.

## Alternatives and consequences

Automatic deployment on every push would publish unfinished scaffold work. A separate hosting provider would require another account. The manual workflow keeps releases deliberate. An administrator must enable Pages with GitHub Actions before release. When switching to PRs, require the check job and review changes to workflows, the worker and storage migrations. A renamed project or domain needs a path review and may require data transfer.
