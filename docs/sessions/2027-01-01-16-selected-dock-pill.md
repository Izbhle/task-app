# 2027-01-01 · 16 · Selected dock pill

## Starting point

Issue #58, exact base `bfbe2c80dc65d8fb2bca703058032366f16cfed6`, T19. The outer installed iOS dock already uses a full pill, but the action roots retained a fixed 20px radius.

## What changed

- Only the selected MUI action in native standalone uses a 9999px radius (CSS normalizes the corners to the rendered dimensions). All four corners match at every position; the existing narrow non-inset bar stays square, selected action still has pill ends. Non-selected action styling, outer dock, other platforms, selection/color/keyboard/tour semantics, safe area and scroll behavior are unchanged.
- Actual browser comparator exercises every selected tab at 320px and 390px in both themes for absent/false/true native capability, all computed corner radii and representative unselected control, plus existing layout, theme, scroll, keyboard, tour, footer/toast and bilingual narrow regressions. Local browser binaries are unavailable; exact Chromium/WebKit CI required. Shared DE/EN v0.8.9 note appended.

## Next session

Independent exact review and both CI, then Closer cumulative hold with #56; Lead dispatches #60 and #63 sequentially. Actual representative visual acceptance on one selected cumulative TEST. No isolated release, no reinstall or new native hardware gate solely for the radius.

Exact initial ordinary CI 53210029953 failed all six new comparator cases because `.Mui-selected` matches both the action root and its label. Count the selected action root specifically; actual `aria-current`, selected and unselected corner checks and the layout acceptance are unchanged. Require fresh exact ordinary/Security CI and review.
