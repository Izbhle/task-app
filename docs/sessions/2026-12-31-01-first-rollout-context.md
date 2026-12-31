# 2026-12-31 · 01 · Truthful first candidate context

## Starting point

Base c997004504f35d16206af022df7582e3cfe9e038, focused correction to TEST-001 (T01, T17–T20). The verified routing-only bootstrap is live; no candidate has been deployed. Existing context is authorized for this specific first rollout, not a general waiver or hardware acceptance.

## What changed

- Release request parser and shared transition/composer accept a separate first-rollout existing-context attestation, bound to the exact verified bootstrap receipt with no test present. Receipt records the actual context type; unknown, stale, reused and production-context requests are rejected.
- Preserve exact tag/SHA, complete PR/CI, actor, receipt, legacy inventory and production promotion checks. Existing-profile stale-controller exposure remains distinct from the bounded legacy replay decision. Verify TEST and exact RC before synthetic edits, never import production data or clear site data. Physical iPhone acceptance remains mandatory.
- Update ADR 0011, README and acceptance ledger. Keep private evidence outside the repository.

## Verification

Node 24: `npm run format` and `npm run check` passed (43 Vitest and 15 deployment/release controls, lint, formatting, TypeScript, build). A read-only live check verified the exact bootstrap receipt and stable artifact hashes; a disposable local compose of a synthetic RC against those public files recorded existing-first-rollout and preserved the stable receipt. Exact-head independent review and hosted Chromium/WebKit CI remain required. No real device outcome, candidate tag or publication in this correction session.

## Next session

Tester verifies current live receipt and historical inventory, tags and separately deploys the reviewed exact candidate after main CI, then verifies live browser/device acceptance before exact stable promotion.
