import { day, local } from "./calendar";
import { priorities, type Ticket, type State, type Profile } from "./model";

function windows(profile: Profile, anchor: number, step: 1 | -1) {
  const result = [];
  for (let i = 0; i <= 7; i++) {
    const date = day(local(day(anchor), step * i));
    if (profile.days.includes(new Date(local(date)).getDay())) {
      result.push([local(date, 0, profile.start), local(date, 0, profile.end)]);
    }
  }
  return result;
}
export function deadline(t: Ticket) {
  return typeof t.due === "string" ? local(t.due, 1) : (t.due ?? Infinity);
}
function start(t: Ticket) {
  return t.from ? local(t.from) : -Infinity;
}
function linked(t: Ticket, s: State) {
  return s.profiles.filter((p) => t.profiles.includes(p.id));
}

export function effective(t: Ticket, s: State) {
  const limit = deadline(t);
  if (limit === Infinity) return limit;
  if (start(t) >= limit) return -Infinity;
  if (!t.profiles.length) return limit;
  let end = -Infinity;
  for (const p of linked(t, s)) {
    for (const [a, b] of windows(p, limit, -1)) {
      const finish = Math.min(b, limit);
      if (Math.max(a, start(t)) < finish) end = Math.max(end, finish);
    }
  }
  return end;
}
export const advance = 48 * 3600000;
export function critical(t: Ticket, s: State, now: number) {
  const end = effective(t, s);
  return t.important && now >= end - advance && now < end;
}
function nextStart(t: Ticket, s: State, now: number) {
  const earliest = Math.max(now, start(t));
  if (!t.profiles.length) return earliest;
  let next = Infinity;
  for (const p of linked(t, s)) {
    for (const [a, b] of windows(p, earliest, 1)) {
      const at = Math.max(a, earliest);
      if (at < Math.min(b, deadline(t))) next = Math.min(next, at);
    }
  }
  return next;
}
export function names(items: { id: string; name: string }[], ids: string[]) {
  return items.filter((i) => ids.includes(i.id)).map((i) => i.name);
}
export type DrawReason =
  | { kind: "place"; places: string[] }
  | { kind: "noTime" }
  | { kind: "availableFrom"; at: number };

export function reasons(t: Ticket, s: State, now: number) {
  const why: DrawReason[] = [];
  if (t.places.length && !t.places.some((id) => s.selected.includes(id)))
    why.push({ kind: "place", places: names(s.places, t.places) });
  const next = nextStart(t, s, now);
  if (next > now)
    why.push(
      next === Infinity
        ? { kind: "noTime" }
        : { kind: "availableFrom", at: next },
    );
  return why;
}
export function ordered(s: State, active: boolean, now: number) {
  const compare = (a: Ticket, b: Ticket) => {
    const left = critical(a, s, now),
      right = critical(b, s, now);
    if (left !== right) return left ? -1 : 1;
    if (left) return effective(a, s) - effective(b, s);
    if (active) return (a.accepted ?? 0) - (b.accepted ?? 0);
    return (
      priorities.indexOf(a.priority) - priorities.indexOf(b.priority) ||
      a.rank - b.rank
    );
  };
  return s.tasks
    .filter((t) => (t.accepted !== null) === active && effective(t, s) > now)
    .sort(
      (a, b) =>
        compare(a, b) || a.created - b.created || a.id.localeCompare(b.id),
    );
}
export type DrawCandidate = Pick<Ticket, "id" | "title">;
type DrawResult = {
  id?: string;
  warnings: { title: string; reasons: DrawReason[] }[];
  outcome: "accepted" | "noMatch" | "empty";
};
function validPlaces(s: State, selected: string[]) {
  return selected.filter((id) => s.places.some((place) => place.id === id));
}
export function previewDraw(s: State, selected: string[], now: number) {
  const view = { ...s, selected: validPlaces(s, selected) };
  const list = ordered(view, false, now);
  const warnings: DrawResult["warnings"] = [];
  let candidate: DrawCandidate | null = null;
  for (const t of list) {
    const why = reasons(t, view, now);
    if (!why.length && !candidate) candidate = { id: t.id, title: t.title };
    if (why.length && critical(t, view, now))
      warnings.push({ title: t.title, reasons: why });
  }
  return {
    candidate,
    warnings,
    outcome: candidate ? "accepted" : list.length ? "noMatch" : "empty",
  } satisfies Omit<DrawResult, "id"> & { candidate: DrawCandidate | null };
}
export function confirmDraw(
  s: State,
  selected: string[],
  now: number,
  expected: DrawCandidate | null,
): DrawResult | { outcome: "stale" } {
  const preview = previewDraw(s, selected, now);
  if (
    preview.candidate?.id !== expected?.id ||
    preview.candidate?.title !== expected?.title
  )
    return { outcome: "stale" };
  s.selected = validPlaces(s, selected);
  const picked = s.tasks.find((t) => t.id === preview.candidate?.id);
  if (picked) picked.accepted = now;
  return {
    id: picked?.id,
    warnings: preview.warnings,
    outcome: preview.outcome,
  };
}
export function draw(s: State, selected: string[], now: number): DrawResult {
  const result = confirmDraw(
    s,
    selected,
    now,
    previewDraw(s, selected, now).candidate,
  );
  if (result.outcome === "stale") throw new Error("Unchanged draw preview");
  return result;
}
