# 2026-12-31 · 09 · Semantic color roles

## Starting point

Issue #28, base `dcf289d968565754f745b493633109c0898b4588` (unit counter change). The existing design contract and palette did not state component-level role choices; MUI and CSS color definitions were maintained separately.

## What changed

- `src/ui/theme.ts` centralizes existing light/dark palette and supplementary CSS surface/structural roles, exposing the same mode through MUI and CssBaseline. `src/main.tsx` selects the mode as before; inactive navigation uses MUI's existing muted-text default instead of repeating its hex values.
- `src/ui/style.css`, `Boards.tsx`, `Editors.tsx`, `GoalUnits.tsx` and `controls.tsx` consume the renamed semantic CSS variables. The decorative outline uses the canvas role rather than a local paper-named override. Distinct existing MUI and structural dividers are retained, as are all existing color values, typography, component behavior and interaction states.
- `docs/style-guide.md`, `AGENTS.md` and `README.md` document the role map and link the code authority. No redesign, storage or update-safety change; internal-only cleanup without a user-facing changelog note.
- `src/ui/theme.test.ts` and `tests/theme.spec.ts` add contrast/binding and live mode-switch regression coverage. `docs/acceptance.md` records intended evidence for T12/T19; retained unit, toast and worker suites exercise prior behavior.

## Verification

Prettier stdin and added-line whitespace inspection passed for all changed paths; run the exact PR head's full check and Chromium/WebKit browser suite through the authorized CI-only small-task route. Actual iPhone behavior is not established by computed CSS; there is no intended visual or interaction change and no device result or release is claimed.

## Next session

Verify exact reviewed head and CI, then preserve the accepted counter release before merging. Tester verifies the exact next candidate and all relevant existing color/behavior checks before production promotion.
