# 2027-01-01 · 09 · Compact date/switch regression correction

## Starting point

Same issue #48 returned after v0.8.4 release preparation failed. Base `8a70f9b11f243b71bb0ed2b3ef4577f3d12e66b2`; TEST run 53153540651, job 164598010751, Verify selected revision failed in WebKit `tests/theme.spec.ts:98`: the MUI switch input resolved visible/enabled/stable, scrolling and click completed, but Playwright `check()` reported unchanged state. 89 browser passes, 1 failure, 2 expected skips. Package/publication never ran; live TEST/PROD remain v0.8.3. Prior PR/main CI passed. The log does not establish a product defect, WebKit issue or infrastructure outage.

## What changed

- Palette comparator explicitly commits the native date field (blur/value assertion) before interacting with the real visible associated switch label; assert unchecked then checked after actual pointer action. Keep urgent card symbol, color and words checks unchanged. The earlier helper targeted the oversized transparent native MUI input and failed immediately after scrolling from the date field; the visible label and separately observed state are the meaningful user interaction. This targets the observed test boundary without speculative app changes, forced clicks, waits, retries or skips.
- Added separate compact 320px browser regressions in both themes for direct visible-label pointer activation immediately following native date entry, keyboard Space toggling off/on, saved urgent symbol/word and persistence after reload and reopening the editor. This directly tests the potentially affected date/switch interaction, independently of the palette comparator. A failed actual interaction must still fail CI and be diagnosed rather than hidden.
- v0.8.5 correction carries genuine v0.8.4 palette note in cumulative changes from production v0.8.3. No new user-visible feature in this correction. No app/runtime/palette/logo/data/dependency/workflow changes. No retag or replay of the failed release.

## Verification

Local `npm run check` passed including 65 unit tests, 19 release/worker tests, strict lint/format and packaged build. Local browser acquisition limitation remains; no local reproduction or proven root cause claimed. Required independent exact review and fresh ordinary Chromium/WebKit and Security CI, followed by full release preparation tests and actual TEST visual acceptance, are mandatory.

## Next session

Closer uses a new immutable regular v0.8.5 candidate after exact merge and required main checks; verify actual representative synthetic visual acceptance before same-tag promotion. Do not equate previous successful run with fresh release readiness.

## Follow-up exact PR failure

PR #51 head `412bdefbfdb0261439d3a109266d556771236d47` ordinary run 53154678799 failed the new compact dark WebKit regression at the actual visible label click after native deadline fill (93 passed, 1 failed, 2 expected skips). Security passed. The source inspection established a draft-state hazard: native input/change/blur and switch handlers each replaced the entire draft from a render snapshot. They now compose against the latest draft, preserve the current clock/date/importance where appropriate, and clear importance when the deadline is removed. This is a bounded robustness correction, not proof that the stale snapshot caused the intermittent failure. The direct visible-label, keyboard and persistence assertions remain. Added bounded event-category/checked-state-only diagnostic installed before native date fill, retrieved only on failure of the synthetic test; no intervening setup between fill and click; no user content or field values, no runtime logging, no CI/workflow changes. Fresh exact review and both CI runs required.
