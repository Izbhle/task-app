# 2026-12-28 · 10 · Route check logo

## Starting point

Branch `design/route-check` from `058b8eb`. Replace the app logo with the supplied rounded-box checkmark and dotted roadmap artwork. T18 covers installation and offline use; this change does not alter application behavior.

## What changed

Replaced `public/mark.svg`, `public/icon-192.png`, `public/icon-512.png` and `public/apple-touch-icon.png` with the supplied revised artwork, retaining the dotted curve and placing the checkmark inside a rounded box. Existing icon paths and manifest settings remain in place. There is no data migration or new runtime dependency.

## Verification

`file` confirmed PNG dimensions of 192 × 192, 512 × 512 and 180 × 180 pixels. Inspected `index.html` and `vite.config.ts` for icon references and manifest sizes. `git diff --check` passed. Repository checks run in GitHub Actions; no real iPhone inspection or publication was performed.

## Next session

Review the icon on an installed iPhone, including its maskable rendering, before a release. Verify T18 on the device as described in the acceptance ledger.
