# 2026-12-31 · 02 · Single version tag

## Starting point

feature/single-version-tag, main base 49e6f8d0234f3ef7c97f3e803f1704cb650731aa. Issue #15 requests one regular tag through test then production, T01 and T17–T20.

## What changed

ADR 0012 refines ADR 0011. Request parser and composer now accept new regular tags only. No production tag operation; production must deploy exactly the accepted test tag/SHA. Historical RC receipts remain readable without allowing new RC deployments. Reject duplicate regular versions of the same revision and retagging a tested revision. Packaging and runtime use the same canonical regular version format regardless of environment; TEST remains visibly distinct by environment. Existing isolation, exact receipt/PR/assets and historical expiry safeguards remain unchanged.

## Verification

Node 24.24.0: npm run check passed formatting, lint, 43 Vitest tests, 15 release-control tests, TypeScript and build. Playwright pinned browser download returned HTTP 403 in Cloud; npm run e2e attempted but browser executables were missing, so local browser launch did not verify behavior. Required GitHub CI must pass Chromium/WebKit. No live release action or historical tag mutation in this implementation session. See CI for exact-head verification.

## Next session

Finish the preceding accepted v0.5.0 production promotion before merging this workflow, then independently verify the new regular test tag and same-tag promotion on the actual live system. Keep private acceptance and owner evidence outside public records; verify truthful client context and request only genuine hardware cases.
