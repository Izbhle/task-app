# 2026-12-30 · 02 · Tester-owned routine release lifecycle

## Starting point

feature/test-environments, PR #13 at d2b8e5de2acb96be9ef56d4c0171f8c46c780069 (main base 93e79fe8ca75c37fda68f85f7bfe8cf118faf6fd). The owner approved a routine release lifecycle: independently reviewed exact-head merge after CI under the task/policy; Tester owns candidate deployment/testing and exact production promotion after every included PR passes required cases. Owner participates only for actual hardware evidence when needed or exceptional safety decisions. No repeated routine approval or extra role.

## What changed

- AGENTS.md, small-tasks.md, README and ADR 0011 align the project policy and preserve the exceptional transition boundary.
- scripts/release-request.mjs + deploy workflow use one narrowly defined owner-authenticated created PR comment as the explicit release operation. Separate tag and deploy jobs isolate GitHub token permissions and reject stale/edited/foreign requests; tag creation alone does not publish. No target code executes in privileged jobs.
- Exact first-parent merge chain and actual merged PR metadata/checks account for every included PR. Candidate receipt records those PR numbers. Production requires exact candidate tag/SHA and all included PR numbers passed, with an opaque digest of private Tester acceptance evidence. Actual automated checks still run, and the exact composed artifact receives its smoke checks. No detailed device or owner evidence enters public repository.
- Current connector supports adding PR comments but has no arbitrary workflow-dispatch or tag-creation tool; cloud CLI is not authenticated. PR #13 creator is authenticated Izbhle. The actual comment actor and tag-write/deploy token rights have not been tested with a live release request; workflow fails closed on different actor or unavailable permissions. No new credentials, repository, or infrastructure.

## Verification

Local Node 24 npm run check passed format/lint, 43 Vitest and 10 deployment/guard/request tests, TypeScript and build. Pinned actionlint v1.7.7 passed workflow validation. Disposable temporary Chromium 158 passed the 23 regular browser scenarios (one deployment smoke skipped by design); pinned CI Chromium/WebKit remain required on final revision. Local composition using actual hashed live v0.4.4 bytes and synthetic candidate/PR/acceptance metadata passed all three states; separate exact composed-site smoke passed on Chromium for bootstrap-only, candidate plus stable, and promoted stable plus accepted candidate. The workflow still requires both engines on the actual selected release artifact before upload. Verify required CI and obtain independent exact-head review again. Actual user hardware acceptance and release transport remain unverified.

## Next session

Preserve current stable release behavior until independently reviewed, exact-head CI and exceptional cutover are ready. Verify historical release-run expiry (no settings change) or independently owner-authorized temporary owner-only environment review/no admin bypass on the existing Pages environment, plus separate pinned routing-only bootstrap and fresh isolated device context. Remove temporary protection only with separate authorization after expiry if appropriate. No settings, merge, tag, release request or publication made in this session. Once safe policy is active, Tester runs the exact candidate checks and promotes without an extra routine owner approval.

Independent review corrections bind exact PR-head check runs to an event-derived PR number, target and SHA (actual old run and check-suite APIs can omit PR associations), corroborate any nonempty API association, and require candidate ancestry and complete retained PR coverage. Tests exercise a green different PR sharing the same SHA, unbound/contradictory runs, queued exact PR checks and stale-candidate ancestry/coverage.
