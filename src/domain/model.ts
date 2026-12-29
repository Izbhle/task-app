import { z } from "zod";
import {
  firstDate,
  frequencies,
  lastDate,
  periodStart,
  type Frequency,
} from "./calendar";

const name = z.string().trim().min(1);
const id = z.uuid();
const stamp = z.int().min(0).max(253402300799999);
const date = z.iso.date().refine((d) => d >= firstDate && d <= lastDate);
const refs = z.array(id).refine((a) => a.length === new Set(a).size);
export const priorities = ["Hoch", "Normal", "Niedrig"] as const;
const place = z.strictObject({ id, name });
const profile = place
  .extend({
    days: z
      .array(z.int().min(0).max(6))
      .min(1)
      .max(7)
      .refine((a) => new Set(a).size === a.length),
    start: z.int().min(0).max(1439),
    end: z.int().min(1).max(1440),
  })
  .refine((p) => p.start < p.end);
const common = {
  id,
  title: name,
  notes: z.string(),
  created: stamp,
  rank: z.int().nonnegative(),
};
const ticket = z
  .strictObject({
    ...common,
    priority: z.enum(priorities),
    places: refs,
    profiles: refs,
    from: date.nullable(),
    due: z.union([date, stamp]).nullable(),
    important: z.boolean(),
    accepted: stamp.nullable(),
  })
  .refine((t) => !t.important || t.due !== null);
const frequency = z.enum(frequencies);
const reminder = z.strictObject({
  enabled: z.boolean(),
  seen: date.nullable(),
});
export const goalV2 = z.strictObject({
  ...common,
  standard: z.string(),
  frequency,
  periodStart: date,
  override: z.string().nullable(),
  nextSchedule: z.strictObject({ frequency, standard: z.string() }).nullable(),
  periodNotes: z.string().nullable(),
  status: z.enum(["Offen", "Erledigt", "Ausgesetzt"]),
});
export const unitLimit = 50;
const count = z.int().positive().max(unitLimit);
const goal = goalV2.extend({
  defaultUnits: count,
  unitOverride: count.nullable(),
  completedUnits: z.int().nonnegative(),
});
export function unitTarget(g: z.infer<typeof goal>) {
  return g.unitOverride ?? g.defaultUnits;
}
function validProgress(status: string, done: number, total: number) {
  return status === "Erledigt" ? done === total : done < total;
}
export const taskEntry = z.strictObject({
  kind: z.literal("task"),
  id,
  ended: stamp,
  status: z.enum(["Abgeschlossen", "Abgebrochen", "Abgelaufen"]),
  task: ticket,
  locations: z.array(name),
  windows: z.array(name),
});
export const periodV2 = z.strictObject({
  kind: z.literal("period"),
  id: name,
  ended: stamp,
  status: z.enum(["Erledigt", "Ausgesetzt"]),
  goalId: id,
  frequency,
  periodStart: date,
  title: name,
  notes: z.string(),
  target: z.string(),
});
const periodEntry = periodV2.extend({
  units: count,
  completedUnits: z.int().nonnegative(),
});
const archive = z.discriminatedUnion("kind", [taskEntry, periodEntry]);
export const schema = z
  .strictObject({
    tasks: z.array(ticket),
    places: z.array(place),
    profiles: z.array(profile),
    goals: z.array(goal),
    history: z.array(archive),
    selected: refs,
    reminders: z.record(frequency, reminder),
    backupHint: z.boolean(),
    badge: z.boolean(),
    permanentUndo: z.boolean(),
    lastExport: stamp.nullable(),
    started: stamp,
  })
  .refine((s) => {
    const ids = [
      ...s.tasks,
      ...s.places,
      ...s.profiles,
      ...s.goals,
      ...s.history,
    ].map((i) => i.id);
    const places = new Set(s.places.map((p) => p.id)),
      profiles = new Set(s.profiles.map((p) => p.id));
    return (
      new Set(ids).size === ids.length &&
      s.selected.every((i) => places.has(i)) &&
      s.tasks.every(
        (t) =>
          t.places.every((i) => places.has(i)) &&
          t.profiles.every((i) => profiles.has(i)),
      ) &&
      s.goals.every(
        (g) =>
          validProgress(g.status, g.completedUnits, unitTarget(g)) &&
          (!g.nextSchedule ||
            (g.status !== "Offen" && g.frequency !== g.nextSchedule.frequency)),
      ) &&
      s.history.every((h) =>
        h.kind === "task"
          ? h.id === h.task.id &&
            (h.status === "Abgelaufen" || h.task.accepted !== null)
          : validProgress(h.status, h.completedUnits, h.units) &&
            h.id === periodId(h.goalId, h.periodStart) &&
            !s.goals.some(
              (g) =>
                g.id === h.goalId &&
                (g.periodStart < h.periodStart ||
                  (g.periodStart === h.periodStart &&
                    (g.status !== h.status ||
                      g.frequency !== h.frequency ||
                      unitTarget(g) !== h.units ||
                      g.completedUnits !== h.completedUnits))),
            ),
      )
    );
  });
export type State = z.infer<typeof schema>;
export type Ticket = State["tasks"][number];
export type Goal = State["goals"][number];
export type Entry = State["history"][number];
export type Profile = State["profiles"][number];
export type Place = State["places"][number];
export const periodId = (id: string, start: string) => id + "/" + start;
export function empty(now: number): State {
  return {
    tasks: [],
    goals: [],
    history: [],
    profiles: [],
    places: [],
    selected: [],
    reminders: {
      daily: { enabled: false, seen: null },
      weekly: { enabled: false, seen: null },
      monthly: { enabled: false, seen: null },
    },
    backupHint: false,
    badge: false,
    permanentUndo: false,
    lastExport: null,
    started: now,
  };
}
export function newTicket(id: string, now: number): Ticket {
  return {
    id,
    title: "",
    notes: "",
    priority: "Normal",
    rank: 0,
    places: [],
    profiles: [],
    from: null,
    due: null,
    important: false,
    accepted: null,
    created: now,
  };
}
export function newGoal(
  id: string,
  now: number,
  frequency: Frequency = "weekly",
): Goal {
  return {
    id,
    title: "",
    notes: "",
    standard: "",
    defaultUnits: 1,
    unitOverride: null,
    completedUnits: 0,
    frequency,
    periodStart: periodStart(frequency, now),
    nextSchedule: null,
    override: null,
    periodNotes: null,
    status: "Offen",
    rank: 0,
    created: now,
  };
}
