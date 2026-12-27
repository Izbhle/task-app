import { z } from "zod";
import { local, monday } from "./calendar";

const name = z.string().trim().min(1);
const id = z.uuid();
const stamp = z.int().min(0).max(253402300799999);
const date = z.iso.date().refine((d) => d >= "1970-01-01" && d < "9999-12-01");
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
const weekStart = date.refine((d) => monday(local(d)) === d);
const goal = z.strictObject({
  ...common,
  standard: z.string(),
  week: weekStart,
  override: z.string().nullable(),
  weekNotes: z.string().nullable(),
  status: z.enum(["Offen", "Erledigt", "Ausgesetzt"]),
});
const archive = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("task"),
    id,
    ended: stamp,
    status: z.enum(["Abgeschlossen", "Abgebrochen", "Abgelaufen"]),
    task: ticket,
    locations: z.array(name),
    windows: z.array(name),
  }),
  z.strictObject({
    kind: z.literal("week"),
    id: name,
    ended: stamp,
    status: z.enum(["Erledigt", "Ausgesetzt"]),
    goalId: id,
    week: weekStart,
    title: name,
    notes: z.string(),
    target: z.string(),
  }),
]);
export const schema = z
  .strictObject({
    tasks: z.array(ticket),
    places: z.array(place),
    profiles: z.array(profile),
    goals: z.array(goal),
    history: z.array(archive),
    selected: refs,
    weekHint: z.boolean(),
    backupHint: z.boolean(),
    badge: z.boolean(),
    permanentUndo: z.boolean(),
    lastExport: stamp.nullable(),
    started: stamp,
    seenWeek: weekStart.nullable(),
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
      s.history.every((h) =>
        h.kind === "task"
          ? h.id === h.task.id &&
            (h.status === "Abgelaufen" || h.task.accepted !== null)
          : h.id === weekId(h.goalId, h.week) &&
            !s.goals.some(
              (g) =>
                g.id === h.goalId &&
                (g.week < h.week ||
                  (g.week === h.week && g.status !== h.status)),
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
export const weekId = (id: string, week: string) => id + "/" + week;
export function empty(now: number): State {
  return {
    tasks: [],
    goals: [],
    history: [],
    profiles: [],
    places: [],
    selected: [],
    weekHint: false,
    backupHint: false,
    badge: false,
    permanentUndo: false,
    lastExport: null,
    started: now,
    seenWeek: null,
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
export function newGoal(id: string, now: number): Goal {
  return {
    id,
    title: "",
    notes: "",
    standard: "",
    week: monday(now),
    override: null,
    weekNotes: null,
    status: "Offen",
    rank: 0,
    created: now,
  };
}
