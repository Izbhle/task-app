# 2027-01-01 · 07 · Approved app logo

## Starting point

Issue #46, branch `feat/approved-logo-46`, base `43d37db4caa1570207fef1077d837b5a77527537`. Apply the approved final B artwork without redesign, including the optical adjustment to the light arrow. T18–T20; no data or schema changes.

## What changed

- Exact approved light `public/mark.svg` (SHA-256 `dce58496caddcd72889123a71bc4c35848e54a77bfb1b62198b8e39d75d05638`) and dark `public/mark-dark.svg` (SHA-256 `8081f5fc0ea49f08fc00df010bcaa836d0d3538df62deeb5500d63de2c7fbffd`). Favicon uses light fallback and a dark-media link. Dark static Home Screen/manifest/Apple icon deliberately uses the stronger contrast; OS does not guarantee dynamic theme or immediate refresh of installed icons. Existing README icon link resolves to updated artwork; no other existing in-app brand image.
- Direct SVG renders with Inkscape 1.4: `inkscape public/mark-dark.svg --export-type=png --export-filename=public/icon-192.png --export-width=192 --export-height=192` (512 and 180 similarly; 180 is `apple-touch-icon.png`). Two independent renders matched bytes; all PNGs opaque, nonbackground pixels within 0.374 of image width from center, inside maskable 0.4 safe radius. Visual inspection at 16/32px and installation sizes retained the approved silhouette; small favicon naturally loses fine shadow detail.
- Existing amber TEST artwork and PNGs stay unchanged; `public/test-icons/mark-dark.svg` is identical to the existing TEST SVG, substituted by unchanged packaging logic in both themes. No change to scope, environment IDs, database, cache namespaces, backups, worker lifecycle, dependency versions or release guard.
- Environment browser regression now checks theme-media references, exact dimensions, TEST distinction and offline requests for both favicon variants and three PNGs. Canonical localized v0.8.3 release note.

## Verification

Source hashes, raster repeatability, actual dimensions/opacity/safe zone and visual size review passed. Local `npm run check` passed: 61 unit, 19 release/worker tests, strict lint/format and packaged build. Inspected packaged favicon references, manifest icons, TEST substitutions and precache paths. Local browser binaries unavailable; exact independent Chromium/WebKit and Security CI mandatory. No native iPhone acceptance claimed.

## Next session

Closer deploys the new exact version to TEST and verifies actual iPhone favicon/install icon, distinct TEST identity, and safe update behavior. Home Screen caching may retain prior icon; never clear production site data to force icon refresh. Verify same-tag promotion only after all required acceptance cases pass.
