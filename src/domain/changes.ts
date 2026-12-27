import { local, day, monday } from "./calendar";
import {
  type State,
  type Ticket,
  type Goal,
  type Entry,
  weekId,
} from "./model";
import { effective, names, ordered, critical } from "./schedule";

export class RuleError extends Error {}
export function requireItem<T extends { id: string }>(list: T[], id: string) {
  const item = list.find((i) => i.id === id);
  if (!item)
    throw new RuleError("Eintrag nicht mehr verfügbar. Bitte erneut öffnen.");
  return item;
}
export function saveTicket(s: State, t: Ticket, now: number, direct = false) {
  if (!t.title.trim()) throw new RuleError("Bitte einen Titel eingeben.");
  if (effective(t, s) <= now)
    throw new RuleError(
      "Keine Gelegenheit vor der Frist. Bitte Datum oder Zeitprofil ändern.",
    );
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
export function closeWeek(
  s: State,
  g: Goal,
  status: "Erledigt" | "Ausgesetzt",
  ended: number,
) {
  if (g.status !== "Offen")
    throw new RuleError("Diese Woche ist bereits beendet.");
  g.status = status;
  s.history.push({
    kind: "week",
    id: weekId(g.id, g.week),
    goalId: g.id,
    week: g.week,
    ended,
    status,
    title: g.title,
    notes: g.weekNotes ?? g.notes,
    target: g.override ?? g.standard,
  });
}
// Only advance the cursor. A deleted snapshot must never be regenerated.
export function reconcile(s: State, now: number) {
  for (const g of s.goals) {
    while (g.week < monday(now)) {
      const next = local(g.week, 7);
      if (g.status === "Offen") closeWeek(s, g, "Ausgesetzt", next - 1);
      g.week = day(next);
      g.status = "Offen";
      g.override = null;
      g.weekNotes = null;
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
  return (
    item.title +
    " · Position " +
    (pos + 1) +
    ("priority" in item ? " · " + item.priority : "")
  );
}
