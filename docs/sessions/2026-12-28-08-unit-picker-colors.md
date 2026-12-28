# 2026-12-28 · 08 · Dark goal unit picker

## Starting point

On fix/dark-goal-unit-picker from 94dd8cc, adjust the goal unit picker's palette under T12 and T19.

## What changed

src/ui/GoalUnits.tsx uses the dark canvas and paper colors for the stepper and number field, respectively. It retains the violet accent and the light stepper tint. The number field declares the current color scheme and gives its options the paper and text colors. Both goal editors use this picker.

## Verification

Run the new computed-style regression in tests/periods.spec.ts through GitHub Actions alongside the existing checks. Local tests and builds were skipped at the owner's request. Browser CSS checks cover page styles. The native picker sheet on a physical iPhone remains unverified. No release was requested.

## Next session

When this change is published, open and close the picker in both goal editors on an iPhone in dark mode and check the number and option contrast.
