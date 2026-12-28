import { expect, it } from "vitest";
import { day, local, nextReset, periodStart, type Frequency } from "./calendar";
import {
  recordUnit,
  setUnitDefault,
  closePeriod,
  reconcile,
  updateSchedule,
} from "./changes";
import { unitTarget, empty, newGoal, type Goal } from "./model";

it.each([
  ["daily", "2028-02-28", "2028-02-28", "2028-02-29"],
  ["daily", "2028-02-29", "2028-02-29", "2028-03-01"],
  ["weekly", "2027-01-01", "2026-12-28", "2027-01-04"],
  ["monthly", "2027-01-31", "2027-01-01", "2027-02-01"],
  ["monthly", "2028-02-29", "2028-02-01", "2028-03-01"],
  ["monthly", "2027-12-31", "2027-12-01", "2028-01-01"],
] as const)(
  "%s uses local boundaries on %s",
  (frequency, date, start, next) => {
    const now = local(date, 0, 720);
    expect(periodStart(frequency, now)).toBe(start);
    expect(nextReset(frequency, start)).toBe(local(next));
  },
);

it.each([
  ["2027-03-28", 23],
  ["2027-10-31", 25],
] as const)("daily reset respects daylight saving on %s", (date, hours) => {
  expect(nextReset("daily", date) - local(date)).toBe(hours * 3600000);
});

const now = local("2027-01-30", 0, 720);
function setup(frequency: Frequency): Goal {
  return {
    ...newGoal(frequency, now, frequency),
    title: "Test",
    standard: "Standard",
    override: "Einmal",
    notes: "Basis",
    periodNotes: "Einmalige Notiz",
  };
}
it("resets only due goals, then advances all three at a shared boundary", () => {
  const s = empty(now);
  const daily = setup("daily"),
    weekly = setup("weekly"),
    monthly = setup("monthly");
  s.goals.push(daily, weekly, monthly);
  closePeriod(s, daily, "Erledigt", now);
  closePeriod(s, monthly, "Ausgesetzt", now);
  const midnight = local("2027-01-31");
  reconcile(s, midnight - 1);
  expect(daily.status).toBe("Erledigt");
  reconcile(s, midnight);
  expect(daily).toMatchObject({
    status: "Offen",
    periodNotes: null,
    override: null,
  });
  expect(weekly.override).toBe("Einmal");
  expect(monthly.status).toBe("Ausgesetzt");
  expect(s.history).toHaveLength(2);
  reconcile(s, local("2027-02-01"));
  for (const g of s.goals)
    expect(g).toMatchObject({
      periodStart: "2027-02-01",
      status: "Offen",
      periodNotes: null,
      override: null,
    });
  expect(s.history).toHaveLength(4);
  expect(s.history[0]).toMatchObject({
    frequency: "daily",
    target: "Einmal",
    notes: "Einmalige Notiz",
    status: "Erledigt",
  });
  expect(s.history[2]).toMatchObject({
    frequency: "daily",
    status: "Ausgesetzt",
    target: "Standard",
    notes: "Basis",
  });
});
it("replays missed months only once, preserving a deleted outcome on clock reversal", () => {
  const s = empty(now),
    goal = setup("monthly");
  s.goals.push(goal);
  const later = local("2027-05-22");
  reconcile(s, later);
  expect(s.history.map((h) => day(h.ended))).toEqual([
    "2027-01-31",
    "2027-02-28",
    "2027-03-31",
    "2027-04-30",
  ]);
  s.history.shift();
  reconcile(s, now);
  reconcile(s, later);
  expect(goal.periodStart).toBe("2027-05-01");
  expect(s.history).toHaveLength(3);
});
it("switches after the current period, with a partial first month and no overlap", () => {
  const s = empty(now),
    g = setup("daily");
  s.goals.push(g);
  g.override = null;
  closePeriod(s, g, "Ausgesetzt", now);
  updateSchedule(g, "monthly", "Monatsziel", now);
  expect(g.standard).toBe("Standard");
  reconcile(s, local("2027-03-01"));
  expect(s.history).toMatchObject([
    { periodStart: "2027-01-30", frequency: "daily", target: "Standard" },
    { periodStart: "2027-01-31", frequency: "monthly", target: "Monatsziel" },
    { periodStart: "2027-02-01", frequency: "monthly", target: "Monatsziel" },
  ]);
  expect(g).toMatchObject({
    frequency: "monthly",
    periodStart: "2027-03-01",
    nextSchedule: null,
  });
});
it("can cancel a pending edit and never reopens a completed period", () => {
  const s = empty(now),
    g = setup("daily");
  s.goals.push(g);
  closePeriod(s, g, "Erledigt", now);
  updateSchedule(g, "weekly", "Woche", now);
  updateSchedule(g, "daily", "Tag", now);
  expect(g.nextSchedule).toBeNull();
  updateSchedule(g, "weekly", "Woche", now);
  expect(g.status).toBe("Erledigt");
  reconcile(s, local("2027-02-01"));
  expect(s.history).toHaveLength(2);
  expect(g).toMatchObject({
    frequency: "weekly",
    standard: "Woche",
    periodStart: "2027-02-01",
  });
});

it("changes open periods immediately and carries the current override until the new reset", () => {
  const s = empty(now),
    g = setup("weekly");
  s.goals.push(g);
  updateSchedule(g, "daily", "Täglich", now);
  expect(g).toMatchObject({
    frequency: "daily",
    periodStart: "2027-01-30",
    status: "Offen",
    override: "Einmal",
    periodNotes: "Einmalige Notiz",
    nextSchedule: null,
  });
  expect(s.history).toHaveLength(0);
  reconcile(s, local("2027-01-31"));
  expect(g).toMatchObject({
    standard: "Täglich",
    override: null,
    periodNotes: null,
  });
  updateSchedule(g, "monthly", "Monat", local("2027-01-31"));
  expect(g.frequency).toBe("monthly");
  reconcile(s, local("2027-02-01"));
  expect(s.history).toMatchObject([
    { frequency: "daily", target: "Einmal", periodStart: "2027-01-30" },
    { frequency: "monthly", target: "Monat", periodStart: "2027-01-31" },
  ]);
});

it("does not carry a skipped midnight into the next month", () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = "America/Santiago";
    expect(new Date(local("2024-09-08")).getHours()).toBe(1);
    expect(nextReset("monthly", "2024-09-08")).toBe(local("2024-10-01"));
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

it.each(["daily", "weekly", "monthly"] as const)(
  "archives partial %s progress and restores the default",
  (frequency) => {
    const now = local("2027-01-31", 0, 720);
    const s = empty(now);
    const g = newGoal(crypto.randomUUID(), now, frequency);
    s.goals.push(g);
    setUnitDefault(g, 3);
    recordUnit(s, g, now);
    expect(g.status).toBe("Offen");
    expect(s.history).toHaveLength(0);
    setUnitDefault(g, 1);
    expect(unitTarget(g)).toBe(3);
    reconcile(s, local("2027-02-01"));
    expect(s.history[0]).toMatchObject({
      units: 3,
      completedUnits: 1,
      status: "Ausgesetzt",
    });
    expect(g.completedUnits).toBe(0);
    expect(unitTarget(g)).toBe(1);
  },
);

it("keeps progress through a frequency change and freezes the finished result", () => {
  const now = local("2027-01-31", 0, 720);
  const s = empty(now);
  const g = newGoal(crypto.randomUUID(), now);
  s.goals.push(g);
  setUnitDefault(g, 2);
  recordUnit(s, g, now);
  updateSchedule(g, "monthly", "", now);
  recordUnit(s, g, now);
  setUnitDefault(g, 5);
  expect(() => recordUnit(s, g, now)).toThrow();
  expect(s.history).toMatchObject([
    { units: 2, completedUnits: 2, status: "Erledigt" },
  ]);
  expect(unitTarget(g)).toBe(2);
  reconcile(s, local("2027-02-01"));
  expect(unitTarget(g)).toBe(5);
});
