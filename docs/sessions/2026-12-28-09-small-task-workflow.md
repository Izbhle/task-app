# 2026-12-28 · 09 · Document the small-task workflow

## Starting point

On docs/small-task-workflow from 88d9eb6, record the two-subagent procedure in a dedicated documentation commit before beginning the translation work. T01–T20 cover application behavior.

## What changed

docs/small-tasks.md records the author and independent reviewer roles, head-specific review and CI, merge authorization, and release timing. AGENTS.md links to the procedure.

## Verification

Reviewed the document against the process used for the goal number picker pull request and ran git diff --cached --check. GitHub Actions provides the repository checks. There was no device verification or publication.

## Next session

Apply the workflow to the German and English translation work in a separate branch and pull request.
