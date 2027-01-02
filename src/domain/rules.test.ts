import { describe, expect, it } from "vitest";
import { empty, newGoal, newTicket, type Profile } from "./model";
import { day, isoWeek, local, monday } from "./calendar";
import {
  critical,
  draw,
  confirmDraw,
  previewDraw,
  effective,
  ordered,
  reasons,
} from "./schedule";
import {
  closePeriod,
  endTask,
  reconcile,
  reorder,
  replaceLinks,
  saveTicket,
} from "./changes";

const now = local("2027-01-06", 0, 17 * 60);
const task = (id: string) => ({ ...newTicket(id, now), title: id });
function fixture() {
  const s = empty(now);
  const work: Profile = {
    id: "work",
    name: "Büro",
    days: [1, 2, 3, 4, 5],
    start: 480,
    end: 1020,
  };
  s.profiles.push(work);
  const t = {
    ...task("A"),
    due: local("2027-01-10", 0, 1080),
    important: true,
    profiles: ["work"],
  };
  s.tasks.push(t);
  return { s, t, work };
}
describe("planning", () => {
  it("T03 combines places and profiles as two separate unions", () => {
    const { s, t, work } = fixture();
    s.profiles.push({ ...work, id: "late", start: 1020, end: 1200 });
    s.places.push({ id: "A", name: "A" }, { id: "B", name: "B" });
    s.tasks[0].places = ["A", "B"];
    t.profiles.push("late");
    s.selected = ["B"];
    expect(reasons(t, s, now)).toEqual([]);
    expect(reasons(t, s, now + 4 * 3600000)).toHaveLength(1);
    expect(draw(s, [], now).id).toBeUndefined();
    expect(draw(s, ["B"], now).id).toBe("A");
  });
  it("T04 keeps manual order and changes priority across groups", () => {
    const s = empty(now);
    for (const id of ["A", "B", "C"]) saveTicket(s, task(id), now);
    s.tasks[2].priority = "Niedrig";
    reorder(s, false, "B", "A", now);
    expect(ordered(s, false, now).map((i) => i.id)).toEqual(["B", "A", "C"]);
    reorder(s, false, "C", "B", now);
    expect(ordered(s, false, now)[0]).toMatchObject({
      id: "C",
      priority: "Normal",
    });
  });
  it("T05 uses the last inclusive start and exclusive end, exactly 48 hours ahead", () => {
    const { s, t } = fixture();
    const end = local("2027-01-08", 0, 17 * 60);
    expect(effective(t, s)).toBe(end);
    expect(critical(t, s, now - 60000)).toBe(false);
    expect(critical(t, s, now)).toBe(true);
    expect(critical({ ...t, important: false }, s, now)).toBe(false);
    expect(draw(s, [], local("2027-01-07", 0, 1140)).id).toBeUndefined();
    reconcile(s, end);
    expect(s.tasks).toHaveLength(0);
    expect(s.history[0].ended).toBe(end);
  });
  it("T06 recomputes overlapping windows, bounded by deadline and start", () => {
    const { s, t, work } = fixture();
    t.due = local("2027-01-08", 0, 1080);
    s.profiles.push({ ...work, id: "later", end: 1200 });
    t.profiles.push("later");
    expect(effective(t, s)).toBe(t.due);
    s.profiles[1].end = 1030;
    expect(effective(t, s)).toBe(local("2027-01-08", 0, 1030));
    expect(() => saveTicket(s, { ...t, from: "2027-01-09" }, now)).toThrow();
  });
  it("T07 draws one alternative while retaining the critical warning", () => {
    const { s, t } = fixture();
    s.places.push({ id: "a", name: "Werkstatt" });
    s.tasks[0].places = ["a"];
    s.tasks.push(task("B"));
    const result = draw(s, [], now);
    expect(result.id).toBe("B");
    expect(result.warnings[0].reasons).toContainEqual({
      kind: "place",
      places: ["Werkstatt"],
    });
    expect(draw(s, [], now).outcome).toBe("noMatch");
    s.tasks = [{ ...t, accepted: now }];
    expect(draw(s, [], now).outcome).toBe("empty");
  });
  it("preview is pure and confirms only the exact first eligible identity and title", () => {
    const s = empty(now);
    s.places.push({ id: "home", name: "Home" });
    s.tasks = [
      { ...task("A"), title: "Same", priority: "Hoch", places: ["home"] },
      { ...task("B"), title: "Same" },
    ];
    const before = structuredClone(s);
    const home = previewDraw(s, ["home"], now);
    expect(home.candidate).toEqual({ id: "A", title: "Same" });
    expect(previewDraw(s, [], now).candidate).toEqual({
      id: "B",
      title: "Same",
    });
    expect(s).toEqual(before);
    expect(confirmDraw(s, [], now, home.candidate)).toEqual({
      outcome: "stale",
    });
    expect(s).toEqual(before);
    s.tasks[0].title = "Renamed";
    expect(confirmDraw(s, ["home"], now, home.candidate)).toEqual({
      outcome: "stale",
    });
    expect(s.tasks.every((t) => t.accepted === null)).toBe(true);
    const current = previewDraw(s, ["home"], now);
    expect(confirmDraw(s, ["home"], now, current.candidate)).toMatchObject({
      id: "A",
      outcome: "accepted",
    });
    expect(s.tasks[1].accepted).toBeNull();
  });
  it("stale time and no-match confirmations never silently add another task", () => {
    const s = empty(now);
    s.tasks = [{ ...task("A"), important: true, due: now + 1000 }, task("B")];
    const current = previewDraw(s, [], now);
    expect(current.candidate?.id).toBe("A");
    expect(confirmDraw(s, [], now + 1000, current.candidate)).toEqual({
      outcome: "stale",
    });
    expect(confirmDraw(s, [], now + 1000, null)).toEqual({ outcome: "stale" });
    expect(s.tasks.every((t) => t.accepted === null)).toBe(true);
    const next = previewDraw(s, [], now + 1000);
    expect(confirmDraw(s, [], now + 1000, next.candidate)).toMatchObject({
      id: "B",
    });
  });
  it("T08/T11 ranks critical by deadline and active regular by acceptance", () => {
    const s = empty(now);
    s.tasks = [
      { ...task("A"), priority: "Hoch" },
      { ...task("B"), important: true, due: now + 2000 },
      { ...task("C"), important: true, due: now + 1000 },
    ];
    expect(draw(s, [], now).id).toBe("C");
    expect(draw(s, [], now).id).toBe("B");
    saveTicket(s, task("D"), now, true);
    expect(draw(s, [], now + 1).id).toBe("A");
    expect(ordered(s, true, now + 1).map((t) => t.id)).toEqual([
      "C",
      "B",
      "D",
      "A",
    ]);
  });
  it("T15 replaces links without modifying terminal snapshots", () => {
    const { s, t } = fixture();
    s.tasks.push({ ...task("B"), profiles: ["work"] });
    endTask(s, t, "Abgelaufen", now);
    replaceLinks(s, "profiles", "work", "");
    expect(s.tasks[0].profiles).toEqual([]);
    expect(s.history[0]).toMatchObject({ windows: ["Büro"] });
  });
});
describe("calendar", () => {
  it("T12/T13 snapshots actual goals, fills gaps once, never rewinds", () => {
    const s = empty(now);
    const g = {
      ...newGoal("g", now),
      title: "Lesen",
      standard: "3",
      override: "2",
    };
    s.goals.push(g);
    closePeriod(s, g, "Erledigt", now);
    g.standard = "4";
    const later = local(g.periodStart, 28);
    for (const n of [later, later, now, later]) reconcile(s, n);
    expect(s.history).toHaveLength(4);
    expect(s.history[0]).toMatchObject({ target: "2", status: "Erledigt" });
    expect(
      s.history
        .slice(1)
        .every(
          (h) =>
            h.kind === "period" &&
            h.status === "Ausgesetzt" &&
            h.target === "4",
        ),
    ).toBe(true);
    expect(g).toMatchObject({
      status: "Offen",
      override: null,
      periodStart: day(later),
    });
    s.history.shift();
    reconcile(s, later);
    expect(s.history).toHaveLength(3);
  });
  it("T14 preserves Monday and date-only expiry across DST and ISO years", () => {
    expect(isoWeek(monday(local("2027-01-01")))).toEqual({
      week: 53,
      year: 2026,
    });
    for (const [date, hours] of [
      ["2027-03-28", 23],
      ["2027-10-31", 25],
    ] as const) {
      const start = local(date);
      expect(effective({ ...task("a"), due: date }, empty(now)) - start).toBe(
        hours * 3600000,
      );
      expect(monday(local(date, 1))).toBe(day(local(date, 1)));
    }
  });
});
