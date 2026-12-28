import { z } from "zod";
import { schema, taskEntry, goalV2, periodV2 } from "../domain/model";
import { local, monday } from "../domain/calendar";

// Both IndexedDB v1 and JSON v1 stored the same weekly-only document.
// Strictly decode the changed fields before validating the converted document.
const week = z.iso.date().refine((d) => monday(local(d)) === d);
const legacyGoal = z.strictObject({
  id: z.string(),
  title: z.string(),
  notes: z.string(),
  rank: z.number(),
  created: z.number(),
  standard: z.string(),
  week,
  override: z.string().nullable(),
  weekNotes: z.string().nullable(),
  status: z.string(),
});
const legacyWeek = z.strictObject({
  kind: z.literal("week"),
  id: z.string(),
  goalId: z.string(),
  week,
  ended: z.number(),
  title: z.string(),
  notes: z.string(),
  target: z.string(),
  status: z.string(),
});
const legacyState = z
  .strictObject({
    ...schema.shape,
    goals: z.array(legacyGoal),
    history: z.array(z.discriminatedUnion("kind", [taskEntry, legacyWeek])),
    weekHint: z.boolean(),
    seenWeek: week.nullable(),
  })
  .omit({ reminders: true });

export function migrateV1(input: unknown) {
  const { goals, history, weekHint, seenWeek, ...rest } =
    legacyState.parse(input);
  return {
    ...rest,
    goals: goals.map(({ week, weekNotes, ...g }) => ({
      ...g,
      frequency: "weekly",
      periodStart: week,
      periodNotes: weekNotes,
      nextSchedule: null,
    })),
    history: history.map((h) => {
      if (h.kind === "task") return h;
      const { week, ...entry } = h;
      return {
        ...entry,
        kind: "period",
        frequency: "weekly",
        periodStart: week,
      };
    }),
    reminders: {
      daily: { enabled: false, seen: null },
      weekly: { enabled: weekHint, seen: seenWeek },
      monthly: { enabled: false, seen: null },
    },
  };
}

const v2 = z.strictObject({
  ...schema.shape,
  goals: z.array(goalV2),
  history: z.array(z.discriminatedUnion("kind", [taskEntry, periodV2])),
});
export function migrateV2(input: unknown) {
  const s = v2.parse(input);
  return schema.parse({
    ...s,
    goals: s.goals.map((g) => ({
      ...g,
      defaultUnits: 1,
      unitOverride: g.status === "Offen" ? null : 1,
      completedUnits: g.status === "Erledigt" ? 1 : 0,
    })),
    history: s.history.map((h) =>
      h.kind === "task"
        ? h
        : { ...h, units: 1, completedUnits: h.status === "Erledigt" ? 1 : 0 },
    ),
  });
}
