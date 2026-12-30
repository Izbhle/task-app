# 2026-12-30 · 01 · Fixed-infrastructure testing and explicit release

## Starting point

feature/test-environments, base 93e79fe8ca75c37fda68f85f7bfe8cf118faf6fd, live v0.4.4. Outcome: test a candidate without changing production application or offline data, using the existing Pages site and one application. T01/T17/T18/T19/T20.

## What changed

- environment.ts and EnvironmentProvider validate and bind runtime environment to fixed local persistence identifiers before workspace startup. Prod IDs/backup format stay unchanged. Test backup format, preference, DB and badge handling prevent accidental mixing; same-origin code is not sandboxed.
- vite.config.ts and scripts/package-site.mjs compile one relative application bundle per revision, package explicit environment identity and separate manifest/icons/cache/worker scope. The worker no longer navigates arbitrary nested paths or performs broad cleanup. Settings and both language catalogs expose TEST and version. Local preview serves both paths.
- Deploy verified environment workflow replaces tag-triggered publication with an explicit main-only action. scripts/deploy-site.mjs validates exact receipt and release identifiers, composes a complete site while retaining the other environment's live bytes, and gates promotion on exact accepted candidate plus identical assets. The pinned legacy bootstrap modifies only the old routing worker, not app files; its separate approval is mandatory. See ADR 0011.
- Synthetic unit/deployment and browser tests cover environment validation, storage and migration, backup boundary, offline/coexistence, version identity and deployment validation. No database schema change.

## Verification

Node 24.24.0, npm ci, npm run check (format, lint, Vitest, deployment tests, TypeScript and build). Playwright's pinned Chromium/WebKit CDN download failed; system Chromium wrapper had no binary. Temporary Chromium 158 from an isolated npm package executed the 22-test browser suite successfully; dependency and local config not committed. CI Chromium/WebKit required on final PR head. No desktop preview. No merge, tag or publication.

Rebuilt v0.4.4 from the exact stable SHA and VITE_APP_VERSION=v0.4.4; every one of 13 emitted files matched actual public HTTPS bytes. In disposable local Chromium, actual old worker served v0.4.4 shell on first /task-app/test/ navigation. Patched worker waited while controlled production window was open; after closing/reopening, production displayed v0.4.4 and candidate displayed TEST and v0.0.0-rc.1. This is browser automation, not physical iPhone evidence. All live files remain untouched.

## Next session

Review exact PR head and required CI. Obtain explicit owner authorization before merge, and a distinct approval for the exact worker bootstrap artifact. Verify device update activation and use synthetic acceptance steps only after safe TEST identity confirmation. No candidate can publish until the verified bootstrap receipt exists. Production promotion requires accepted candidate SHA and explicit owner authorization; rollback cannot undo local data upgrades.

Independent review fixes: require owner/ref/first-attempt checks directly on publish job, guard historical rerun window until existing environment protection is separately configured or the window expires, recheck actual live state at publication, and restrict first candidate rollout to a confirmed isolated client context. Smoke-test exact composed artifact before upload, and add deterministic legacy worker routing regression. No settings are changed. Current legacy rerun window is still open; discuss owner-only required review and no-admin-bypass before any cutover merge or activation rather than silently blocking releases.

After review corrections, local Chromium 158 passed 23 browser tests (deployment-smoke intentionally skipped in regular suite) and three composed-site smoke runs separately: patched v0.4.4 bootstrap only, v0.4.4 plus candidate, and promoted stable plus accepted candidate. The exact dry-run compositions and publishing-state guard passed using the pinned legacy bytes and identical candidate/stable application assets. Physical iPhone and CI WebKit are still pending. No live changes.
