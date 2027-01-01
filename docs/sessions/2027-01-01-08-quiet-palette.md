# 2027-01-01 · 08 · Quieter semantic palette

## Starting point

Issue #48, branch `feat/quiet-palette-48`, base `a6a9f66aafe75163c7914633738e0185eab0ae75`. Approved direction: warm neutral foundations, reduced green/pastel cast, reserved evergreen and quiet plum accents, neutral ordinary fields and support icons. Keep layout, approved logo, urgency meaning, data/runtime behavior and TEST isolation unchanged. T19 and related T12/T16.

## What changed

- `src/ui/theme.ts` remains the single mode-selected source: neutral canvas/paper/text, muted sage action plus goal plum roles, neutral illustration and stronger input outlines, distinct amber TEST and existing urgent red. Explicit contained on-accent text, ordinary icon and divider roles; ordinary field hover, focus/error and disabled semantics retained. Supporting/ordinary task icons and empty illustration use neutral roles, not category or primary accent. No layout or application behavior changes.
- The style guide/design contract document role choices; actual component tests assert both mode values, task/urgency/goal progress, neutral supporting icons, settings/ordinary picker, focus, toast roles and preserved draft. Existing normal/hover/focus/disabled comparisons and 320px regression remain. Canonical localized v0.8.4 release note.
- No logo, dependency, schema, persistence, release workflow or dock change.

## Verification

Local `npm run check` passed: 64 unit tests (including contrast and changelog), 19 release/worker tests, strict lint/format and packaged build. Actual pinned local Playwright Chromium acquisition returned HTTP 403 (existing limitation); no alternative credentials/downloads. Required ordinary/Security CI and independent review remain mandatory. Actual representative light/dark visual inspection is assigned to Closer on the exact live TEST candidate before production, after premerge component comparator, exact independent review and mandatory CI. No local screenshot pass is claimed; no workflow changes or temporary screenshot logging. No hardware evidence claimed.

## Next session

Closer verifies exact TEST palette and actual representative UI acceptance under normal release policy, then same-tag promotion only once all required cases pass. Distinguish subjective visual balance and native behavior from computed comparator evidence.
