# Small-task workflow

Use this workflow for a focused change with a clear outcome. Keep each independent change in its own commit. Use a separate pull request when one change should land before the next one starts.

1. Ask a GPT-6.2 Sol subagent to implement the change. Start from the current `origin/main` on a focused branch. Read [AGENTS.md](../AGENTS.md), identify the relevant acceptance cases and keep the diff within the requested scope. Add a session record.
2. Push the branch and open a pull request against `main`. Report the PR URL and head commit. Run the repository checks as directed in AGENTS.md. When the owner asks for CI-only verification, use GitHub Actions for the checks and skip duplicate local tests and builds.
3. Ask a different GPT-6.2 Sol subagent to review the PR independently at that head commit. If the reviewer finds an issue, the implementer fixes it and pushes the update. Review the new head and wait for its required checks.
4. When the owner has authorized the merge, the reviewer merges the reviewed commit after its GitHub Actions checks pass. Use `gh pr merge <number> --merge --match-head-commit <reviewed-sha>` to ensure the merge targets that head. If the head changes, review it and verify its checks again.
5. Confirm the PR is merged and report the merge commit and verification result. A merge to `main` runs checks. Publish through the [tagged release workflow](adr/0006-tagged-pages.md) only when the owner requests a release.
