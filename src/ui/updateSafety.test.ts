import { expect, it } from "vitest";
import { createUpdateHold } from "./updateSafety";

it("holds an update through overlapping transactions and backup operations, then settles once", () => {
  let now = 0;
  const guard = createUpdateHold(() => now);
  expect(guard.blocked()).toBe(false);
  const write = guard.hold();
  const backup = guard.hold();
  now = 10000;
  expect(guard.blocked()).toBe(true);
  write();
  now = 20000;
  expect(guard.blocked()).toBe(true);
  backup();
  now = 21499;
  expect(guard.blocked()).toBe(true);
  now = 21500;
  expect(guard.blocked()).toBe(false);
  backup();
  expect(guard.blocked()).toBe(false);
});
