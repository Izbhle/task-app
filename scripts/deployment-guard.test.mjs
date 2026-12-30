import { test } from "node:test";
import { equal } from "node:assert/strict";
import { cutoverAllowed } from "./deployment-guard.mjs";
test("historical reruns require owner-only approval protection until the 30-day window expires", () => {
  const now = Date.parse("2026-12-30T00:00:00Z");
  const recent = [{ created_at: "2026-12-29T16:00:24Z" }],
    old = [{ created_at: "2026-11-01T00:00:00Z" }];
  equal(
    cutoverAllowed(
      recent,
      { can_admins_bypass: true, protection_rules: [] },
      now,
    ),
    false,
  );
  equal(cutoverAllowed(old, null, now), true);
  equal(cutoverAllowed([{ created_at: "unknown" }], null, now), false);
  const protectedEnv = {
    can_admins_bypass: false,
    protection_rules: [
      {
        type: "required_reviewers",
        prevent_self_review: false,
        reviewers: [{ type: "User", reviewer: { login: "Izbhle" } }],
      },
    ],
  };
  equal(cutoverAllowed(recent, protectedEnv, now), true);
  equal(
    cutoverAllowed(recent, { ...protectedEnv, can_admins_bypass: true }, now),
    false,
  );
  equal(
    cutoverAllowed(
      recent,
      {
        ...protectedEnv,
        protection_rules: [
          {
            ...protectedEnv.protection_rules[0],
            reviewers: [{ type: "Team", reviewer: { login: "other" } }],
          },
        ],
      },
      now,
    ),
    false,
  );
});
