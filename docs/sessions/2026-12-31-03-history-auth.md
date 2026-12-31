# 2026-12-31 · 03 · Authenticate historical inventory reads

## Starting point

feature/authenticated-history-guard, base 121dffdb10230c36aa78660559962aa26aef9e12, same issue #15. The first regular test tag request run 52939321201 failed at historical release inventory HTTP 403 before creating a tag. Job permissions included Actions: read and a masked job token was supplied; the guard did not use that token. The unauthenticated request is a demonstrated defect, but the precise server denial reason is not established by the logs.

## What changed

The historical guard now uses the existing job-scoped GH_TOKEN only for GET on the exact repository's historical workflow-run inventory endpoint. Require a token, reject other paths/events/pages and redirects, keep timeout and no-cache, and fail closed on errors without unauthenticated fallback, retries, response body or token leakage. Status and allowlisted numeric rate metadata only are useful for diagnosis. Existing complete paginated inventory validation, exact pinned eight-plus-eight snapshots, marker, baseline and expiry checks are unchanged; no workflow permission or release protocol changes.

## Verification

Regression tests cover scoped auth header, exact endpoint, redirect and missing token rejection, sanitized HTTP/network/JSON failures, no retry and propagation into the cutover gate. Existing historical run and release checks remain mandatory. No tag or deployment action performed. Required browser checks run in GitHub CI; local pinned browser binaries were unavailable on the preceding implementation session.

## Next session

Independently review and merge only after exact-head CI and current live receipt verification. Tester uses a fresh explicit request on the corrected main revision after verifying no prior tag or deployment occurred; never rerun the failed historical request. Keep the existing regular tag identity workflow and tested promotion safeguards.
