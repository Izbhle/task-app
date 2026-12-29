import { day, nextReset, type Frequency } from "./calendar";
import {
  type State,
  type Ticket,
  type Goal,
  type Entry,
  periodId,
  unitTarget,
} from "./model";
import { effective, names, ordered, critical } from "./schedule";

type RuleErrorCode =
  | "missingEntry"
  | "titleRequired"
  | "noChanceBeforeDue"
  | "periodAlreadyEnded"
  | "unitsRemaining"
  | "dataConflict"
  | "invalidBackup"
  | "periodChangedCheck"
  | "periodEndedReopen"
  | "periodChangedReopen"
  | "newExpirations";

export class RuleError extends Error {
  constructor(readonly code: RuleErrorCode) {
    super(code);
  }
}
export function requireItem<T extends { id: string }>(list: T[], id: string) {
  const item = list.find((i) => i.id === id);
  if (!item) throw new RuleError("missingEntry");
  return item;
}
export function saveTicket(s: State, t: Ticket, now: number, direct = false) {
  if (!t.title.trim()) throw new RuleError("titleRequired");
  if (effective(t, s) <= now) throw new RuleError("noChanceBeforeDue");
  const old = s.tasks.find((i) => i.id === t.id);
  const rank =
    old && old.priority === t.priority
      ? old.rank
      : Math.max(-1, ...s.tasks.map((i) => i.rank)) + 1;
  const value = {
    ...t,
    title: t.title.trim(),
    rank,
    created: old?.created ?? now,
    accepted: direct ? now : t.accepted,
  };
  if (old) Object.assign(old, value);
  else s.tasks.push(value);
}
export function endTask(
  s: State,
  t: Ticket,
  status: Extract<Entry, { kind: "task" }>["status"],
  ended: number,
) {
  s.history.push({
    kind: "task",
    id: t.id,
    status,
    ended,
    task: t,
    locations: names(s.places, t.places),
    windows: names(s.profiles, t.profiles),
  });
  s.tasks = s.tasks.filter((i) => i.id !== t.id);
}
export function updateSchedule(
  goal: Goal,
  frequency: Frequency,
  standard: string,
  now: number,
) {
  if (goal.frequency !== frequency) {
    if (goal.status !== "Offen") {
      goal.nextSchedule = { frequency, standard };
      return;
    }
    // Move the open period without recording a skipped goal or backdating it.
    if (day(now) > goal.periodStart) goal.periodStart = day(now);
    goal.frequency = frequency;
  }
  goal.standard = standard;
  goal.nextSchedule = null;
}

export function setUnitDefault(goal: Goal, units: number) {
  // A lower default must not discard progress or implicitly finish this period.
  if (
    goal.unitOverride === null &&
    (goal.status !== "Offen" || units <= goal.completedUnits)
  )
    goal.unitOverride = goal.defaultUnits;
  goal.defaultUnits = units;
}

export function recordUnit(s: State, g: Goal, now: number) {
  if (g.status !== "Offen") throw new RuleError("periodAlreadyEnded");
  if (g.completedUnits + 1 === unitTarget(g))
    closePeriod(s, g, "Erledigt", now);
  else g.completedUnits++;
}

export function closePeriod(
  s: State,
  g: Goal,
  status: "Erledigt" | "Ausgesetzt",
  ended: number,
) {
  if (g.status !== "Offen") throw new RuleError("periodAlreadyEnded");
  const units = unitTarget(g);
  if (status === "Erledigt") {
    if (g.completedUnits + 1 !== units) throw new RuleError("unitsRemaining");
    g.completedUnits++;
  }
  g.unitOverride = units;
  g.status = status;
  s.history.push({
    kind: "period",
    id: periodId(g.id, g.periodStart),
    goalId: g.id,
    periodStart: g.periodStart,
    frequency: g.frequency,
    ended,
    status,
    title: g.title,
    notes: g.periodNotes ?? g.notes,
    units,
    completedUnits: g.completedUnits,
    target: g.override ?? g.standard,
  });
}
// Only advance the cursor. A deleted snapshot must never be regenerated.
export function reconcile(s: State, now: number) {
  for (const g of s.goals) {
    let next = nextReset(g.frequency, g.periodStart);
    while (next <= now) {
      if (g.status === "Offen") closePeriod(s, g, "Ausgesetzt", next - 1);
      g.periodStart = day(next);
      if (g.nextSchedule) {
        g.frequency = g.nextSchedule.frequency;
        g.standard = g.nextSchedule.standard;
        g.nextSchedule = null;
      }
      next = nextReset(g.frequency, g.periodStart);
      g.status = "Offen";
      g.completedUnits = 0;
      g.unitOverride = null;
      g.override = null;
      g.periodNotes = null;
    }
  }
  for (const t of s.tasks) {
    const end = effective(t, s);
    if (end <= now)
      endTask(s, t, "Abgelaufen", Number.isFinite(end) ? end : now);
  }
}
export function replaceLinks(
  s: State,
  kind: "profiles" | "places",
  id: string,
  replacement: string,
) {
  const replace = (ids: string[]) => [
    ...new Set(ids.map((i) => (i === id ? replacement : i)).filter(Boolean)),
  ];
  for (const t of s.tasks) t[kind] = replace(t[kind]);
  if (kind === "places") {
    s.selected = replace(s.selected);
    s.places = s.places.filter((p) => p.id !== id);
  } else s.profiles = s.profiles.filter((p) => p.id !== id);
}

export function reorder(
  s: State,
  goals: boolean,
  from: string,
  to: string,
  now: number,
) {
  const list: (Goal | Ticket)[] = goals
    ? [...s.goals].sort((a, b) => a.rank - b.rank)
    : ordered(s, false, now).filter((t) => !critical(t, s, now));
  const item = requireItem<Goal | Ticket>(list, from),
    target = requireItem<Goal | Ticket>(list, to);
  const pos = list.indexOf(target);
  if ("priority" in item && "priority" in target)
    item.priority = target.priority;
  const sorted: (Goal | Ticket)[] = [...list];
  sorted.splice(sorted.indexOf(item), 1);
  sorted.splice(pos, 0, item);
  sorted.forEach((v, i) => {
    v.rank = i;
  });
  return {
    title: item.title,
    position: pos + 1,
    priority: "priority" in item ? item.priority : undefined,
  };
}
