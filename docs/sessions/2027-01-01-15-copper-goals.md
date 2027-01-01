# 2027-01-01 · 15 · Copper-orange goal role

## Starting point

Issue #56, exact base `43bd5c55f6110507b62e404d881d299159e454e6`, actual both v0.8.8. Owner approved restrained orange instead of purple for goals only; all other accepted color roles, branding, layout and behavior remain. T19, cumulative UI window #56/#58/#60/#63.

## What changed

- Central secondary goal main/surface light `#98572f`/`#f5eee8`, dark `#dca27b`/`#352e28` (goal accent on matching goal surface 4.89:1/6.04:1; contained action text 5.62:1/7.60:1). New measured dark-mode hover test caught automatic MUI 0.3 darkening at only 3.94:1; explicit central secondary.dark hover light `#7f4827`, dark `#c38e6b` give on-accent text 7.35:1/5.93:1, preserve pointer/focus semantics and do not alter any primary/ordinary token. No per-component hue literals. Semantic goalTone presentation flag replaces outdated purple naming without behavior change.
- Goal repeat, progress, goal-specific action and archived goal period roles retain their existing semantic assignments. Visible TEXT/count and symbol semantics do not rely on hue; ordinary inputs and their stepper/disabled/hover/focus states neutral. Amber TEST token unchanged and independently distinct from copper, with explicit TEST label; urgency red symbol/word, primary evergreen/mint, neutral foundations/support, favicon/logo/manifest and installation art unchanged. Style guide and design contract aligned. No tour text or steps need changes (role styling only, no interaction/navigation change; full tour tests retained).
- Add developer-authored DE/EN copper goal note to the shared regular v0.8.9 entry; successor tasks append real user-facing changes to same version, not additional tags.

## Verification

Local `npm run check` passed including 67 Vitest tests, 19 release/worker tests, strict lint/format and packaged build after the hover contrast correction. Token tests require actual goal accent on goal/paper/canvas, contained normal/hover contrast, ordinary field borders >=3 and separate TEST/primary roles. Actual T19 browser comparators verify changed and retained role colors at 320px, real goal icon/progress/action normal/hover (computed text contrast), keyboard focus, adjacent period form input and save action, theme switching and explicit actual TEST marker. Existing period/browser tests cover counter hover/focus/disabled and persistence in both editors/themes, other task/urgent/notification/navigation/tour/regression cases retained. Both pinned local browser executables absent; established CI-only exact Chromium/WebKit, no local visual or browser pass claimed. Actual representative synthetic visual acceptance on exact cumulative TEST by Closer remains mandatory; no old #48 diagnostic authority or unnecessary hardware gate solely CSS. No logo/reinstall or unrelated scope.

## Next session

Closer retains #56 open after independently reviewed exact PR merge/main CI. Lead assigns #58, #60, then #63 serially within one compatible cumulative UI candidate v0.8.9. Closer verifies exact actual representative goal/task/forms/overview both modes and remaining task-specific cases, then same-tag promotion/closures. No separate partial deployment or owner reinstall.
