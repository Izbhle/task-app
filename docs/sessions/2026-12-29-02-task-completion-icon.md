# 2026-12-29 · 02 · Match the task completion icon to the app mark

## Starting point

On `fix/task-completion-icon` from `origin/main` at `d506c15`, use the rounded square from the app mark for completed tasks (T10, T19).

## What changed

- `src/ui/Boards.tsx` uses the Lucide checked square on completed task cards and shares it between the archive tab and its empty state. Task cards use the same icon size and rounded outline in open and completed states.
- `tests/app.spec.ts` checks the open task, completed task and archive tab icons in the existing offline flow.

## Verification

Source inspection confirmed that Lucide's open and checked squares have identical outlines. GitHub Actions runs `npm run check` and `npm run e2e` on the pull request with Chromium and WebKit on Linux. Verification is CI-only. No iPhone run or publication was performed.

## Next session

During the next authorized iPhone release check, open an ordinary task and complete it. Compare the outline before and after completion, then check the archive tab at enlarged text size.
