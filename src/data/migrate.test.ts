import "fake-indexeddb/auto";
import Dexie from "dexie";
import { it, expect } from "vitest";
import { local } from "../domain/calendar";
import { closePeriod, updateSchedule } from "../domain/changes";
import { newGoal } from "../domain/model";
import { createStore, parseBackup, serialize } from "./store";

const now = local("2027-01-06", 0, 720);
const goalId = "87e95303-d2ad-4b54-a883-1caa4e67472b";
const data = {
  tasks: [],
  places: [],
  profiles: [],
  selected: [],
  weekHint: true,
  seenWeek: "2027-01-04",
  backupHint: false,
  badge: false,
  permanentUndo: false,
  lastExport: null,
  started: now,
  goals: [
    {
      id: goalId,
      title: "Lesen",
      standard: "Buch",
      notes: "Notiz",
      week: "2027-01-04",
      override: "Kapitel",
      weekNotes: "Montag",
      created: local("2026-12-29"),
      rank: 3,
      status: "Offen",
    },
  ],
  history: [
    {
      id: goalId + "/2026-12-28",
      kind: "week",
      goalId,
      week: "2026-12-28",
      title: "Lesen",
      ended: local("2027-01-01"),
      notes: "Alt",
      target: "Roman",
      status: "Erledigt",
    },
  ],
};
const legacyFile = JSON.stringify({
  format: "izbhle-task-app",
  version: 1,
  exportedAt: new Date(now).toISOString(),
  data,
});
async function seed(name: string, original: typeof data) {
  const db = new Dexie(name);
  db.version(1).stores({ workspace: "id" });
  await db.table("workspace").put({ id: 1, version: 7, data: original });
  db.close();
}
it("migrates installed v1 data and a v1 backup identically, preserving IDs and overrides", async () => {
  await seed("legacy", data);
  const db = createStore(() => now, "legacy");
  const { snapshot } = await db.transact();
  expect(snapshot.version).toBe(8);
  expect(snapshot.data).toEqual(parseBackup(legacyFile));
  expect(snapshot.data.goals[0]).toMatchObject({
    frequency: "weekly",
    periodStart: "2027-01-04",
    rank: 3,
    override: "Kapitel",
    periodNotes: "Montag",
  });
  expect(snapshot.data.history[0]).toMatchObject({
    id: data.history[0].id,
    kind: "period",
    frequency: "weekly",
    target: "Roman",
    periodStart: "2026-12-28",
  });
  expect(snapshot.data.reminders.weekly).toEqual({
    enabled: true,
    seen: "2027-01-04",
  });
  expect(snapshot.data.reminders.daily.enabled).toBe(false);
  db.close();
  const reopened = createStore(() => now, "legacy");
  expect((await reopened.transact()).snapshot).toEqual(snapshot);
  reopened.close();
});
it("rolls back a failed upgrade without touching the old workspace", async () => {
  const invalid = structuredClone(data);
  invalid.goals[0].week = "2027-01-05";
  await seed("rollback", invalid);
  const db = createStore(() => now, "rollback");
  await expect(db.transact()).rejects.toThrow();
  db.close();
  const read = new Dexie("rollback");
  read.version(1).stores({ workspace: "id" });
  expect(await read.table("workspace").get(1)).toEqual({
    id: 1,
    version: 7,
    data: invalid,
  });
  read.close();
  expect(() =>
    parseBackup(legacyFile.replace("2027-01-04", "2027-01-05")),
  ).toThrow();
});
it("round-trips v2 mixed schedules and archives, rejecting inconsistent snapshots", () => {
  const s = parseBackup(legacyFile);
  const g = { ...newGoal(crypto.randomUUID(), now, "daily"), title: "Yoga" };
  s.goals.push(g);
  closePeriod(s, g, "Erledigt", now);
  updateSchedule(g, "monthly", "Kurs", now);
  const json = serialize(s, now);
  expect(JSON.parse(json).version).toBe(2);
  expect(parseBackup(json)).toEqual(s);
  expect(() =>
    parseBackup(
      json.replace('"frequency": "daily"', '"frequency": "quarterly"'),
    ),
  ).toThrow();
  expect(() =>
    parseBackup(json.replace('"frequency": "daily"', '"frequency": "weekly"')),
  ).toThrow();
});
