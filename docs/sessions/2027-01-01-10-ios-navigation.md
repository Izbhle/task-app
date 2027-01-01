# 2027-01-01 · 10 · Installed iOS tab bar

## Starting point

Issue #49, base `80c246c7605b2a0937f08bd95d2df804e65658d0`, both live environments v0.8.5. Approved low-effort installed-iOS-only treatment; T19.

## What changed

- The existing navigation receives a class only when the native `navigator.standalone` capability is exactly true. This is intentionally not general display-mode detection or UA sniffing. The same four real controls, normal flow, labels and tour interactions remain.
- The bar uses an inset rounded surface on the neutral canvas with the existing palette and a quiet boundary; no overlay, blur, faux native material, extra vertical height, clipping or new dependency. At under 360px the existing full-width treatment remains, with native horizontal and bottom safe-area clearance. Other platforms and regular Safari retain the previous presentation. OS Dock behavior and app icons are unchanged.
- Added localized v0.8.6 user-facing note. Tour chapter content, progression and labels unchanged; installed-mode cue remains real focusable and independently tested. No data or backup change.

## Verification

Local `npm run check` passed: 66 Vitest tests, 19 release/worker tests, strict lint/format and packaged build. Both pinned local browser executables are absent; established CI-only route, no local browser pass claimed. Ordinary Chromium/WebKit plus Security CI required. Browser simulations exercise capability true, false and absent; light/dark, keyboard and focus, 320px English with larger text, landscape resize, toast/footer geometry and tour cue. They cannot establish actual iPhone native safe areas, orientation or keyboard. No claim of device pass or release yet.

## Next session

Closer verifies exact tested immutable v0.8.6 in TEST, including installed iPhone navigation, keyboard/safe area and orientation without reinstall or data clearing, prior to same-tag promotion. Existing logo and palette retained.
