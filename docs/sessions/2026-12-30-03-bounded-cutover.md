# 2026-12-30 · 03 · Bounded initial cutover risk

## Starting point

feature/test-environments, PR #13 at e9b976d46e8c515d2b84154682d888aa0b14792c, unchanged main base 93e79fe8ca75c37fda68f85f7bfe8cf118faf6fd. The owner explicitly selected the one-time initial cutover after review/CI, knowingly accepting residual deliberate historical rerun exposure until the existing window expires; no old reruns, no permanent extra approval gate, and no new settings. Normal tester promotion remains exact tested-tag only after all required acceptance. No user-data/backup contents recorded here.

## What changed

- Pin public historical run inventory to the actual 8 legacy deployment and 8 tag-announcement runs, all complete, successful, first attempt. Last deployment 52558583521 began 2026-12-29 16:00:24 UTC; original rerun-window expiry is 2027-01-28 16:00:24 UTC.
- deployment-guard verifies full inventory and no in-flight historical activity before bounded cutover, fails closed on any mismatch or incomplete data, and permits only exact pinned bootstrap or continuation of its verified receipt marker during the approved window. After expiration the ordinary verified-expiry/no-in-flight deployment rule takes over. The release request already checks actual baseline/receipt bytes before this gate; normal CI, ancestry, acceptance and explicit tag/deploy operations unchanged.
- Preserve exact bootstrap artifact, first isolated-device checks and the no-old-reruns boundary. No new settings or platform approval requirement. See ADR 0011.

## Verification

Node 24 standard checks plus targeted guard/receipt tests. Read-only actual readiness check verified all 13 pinned live stable files, absence of the new deployment receipt, and all 16 historical run records unchanged/completed; no live request. GitHub-hosted CI jobs on prior PR heads are queued with no assigned runner or steps; admin endpoints for runner/permissions require authentication. No rerun or settings change. Exact-head independent review and required CI remain mandatory. No merge, live request, release, tag, repository settings or replay in this session.

## Next session

The Tester/Dot recheck exact review/CI, current historical inventory, no legacy jobs in flight, and the live pinned baseline before initial cutover. After the exact routing-only artifact is approved under that bounded decision, verify served production and first isolated candidate/device cases. If any baseline or run activity changed, stop and reconcile. Backup existence does not prove restored data or prevent replay. No additional routine owner acceptance once all required candidate cases pass; respect any other exceptional authority and platform controls.
