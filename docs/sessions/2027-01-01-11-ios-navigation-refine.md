# 2027-01-01 · 11 · Full pill and scroll boundary treatment

## Starting point

Same issue #49 returned after actual installed iOS v0.8.6 TEST at `25a10be9525e3da99cf7de4bb9173d8de1861178`. Owner requests fully rounded dock ends and, if practical, stable header/dock during top/bottom swipe. No production promotion of v0.8.6; prod v0.8.5. T19.

## What changed

- Use 9999px outer bar radius so CSS corner normalization produces actual semicircular ends at the rendered bar height, including wrapped labels. Preserve prior nav action styles, border and normal flow, narrow full-width fallback, actual safe area and semantic palette.
- Installed-only vertical CSS overscroll behavior on root/body and actual main scroller, through the existing capability class. No scroll locking, fixed overlay, JavaScript interception or UA sniff; ordinary scroll, native keyboard, zoom, touch and horizontal browser gestures remain available. WebKit documents CSS overscroll behavior from [Safari 16](https://webkit.org/blog/13152/webkit-features-in-safari-16-0/), but [short document overscroll](https://bugs.webkit.org/show_bug.cgi?id=244232) has had platform-specific limitations. This is a safe low-effort attempt, not a guarantee of native rubber-band suppression.
- Consolidate the unreleased v0.8.6 user-facing note into v0.8.7, describing the effective pill treatment in both languages; no claim that native edge motion is eliminated. No palette/logo/data changes. Tour semantics unchanged.

## Verification

Local `npm run check` passed: 66 Vitest tests, 19 release/worker tests, strict lint/format and packaged build. Both pinned local browser executables absent; established CI-only route, no local browser pass claimed. Exact independent ordinary/Security CI required. Browser regressions inspect full radius and installed-only root/main overscroll properties, non-installed behavior, real main wheel scrolling to each boundary and unchanged header/nav bounding boxes, alongside existing focus/footer/toast/theme/bilingual/narrow and orientation scenarios. Real installed-iPhone acceptance still necessary; desktop wheel and CSS cannot prove iOS rubber-banding.

## Next session

Closer full fresh regular v0.8.7 TEST; confirm actual full pill, tabs, ordinary scroll, keyboard/safe area, and top/bottom swipes. If native motion remains due to platform, do not introduce scroll lock or overlay; report concrete limitation and preserve optional scope. Same-tag promotion after required acceptance; no v0.8.6 retag or production replay.
