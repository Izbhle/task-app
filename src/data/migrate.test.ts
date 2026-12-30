import "fake-indexeddb/auto";
import Dexie from "dexie";
import { it, expect } from "vitest";
import { local } from "../domain/calendar";
import { closePeriod, updateSchedule } from "../domain/changes";
import { migrateV1 } from "./migrate";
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
  expect(snapshot.version).toBe(9);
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
it("round-trips v3 mixed schedules and archives, rejecting inconsistent snapshots", () => {
  const s = parseBackup(legacyFile);
  const g = { ...newGoal(crypto.randomUUID(), now, "daily"), title: "Yoga" };
  s.goals.push(g);
  closePeriod(s, g, "Erledigt", now);
  updateSchedule(g, "monthly", "Kurs", now);
  const json = serialize(s, now);
  expect(JSON.parse(json).version).toBe(3);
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

it("upgrades v2 storage and backup to single units, rejecting invalid v3 progress", async () => {
  const original = migrateV1(data);
  const old = new Dexie("units");
  old.version(2).stores({ workspace: "id" });
  await old.table("workspace").put({ id: 1, version: 4, data: original });
  old.close();
  const db = createStore(() => now, "units");
  const { snapshot } = await db.transact();
  db.close();
  const restored = parseBackup(
    JSON.stringify({ ...JSON.parse(legacyFile), version: 2, data: original }),
  );
  expect(snapshot.data).toEqual(restored);
  expect(restored.goals[0]).toMatchObject({
    defaultUnits: 1,
    completedUnits: 0,
    unitOverride: null,
  });
  expect(restored.history[0]).toMatchObject({ units: 1, completedUnits: 1 });
  Object.assign(restored.goals[0], {
    defaultUnits: 4,
    unitOverride: 3,
    completedUnits: 2,
  });
  const json = serialize(restored, now);
  expect(parseBackup(json)).toEqual(restored);
  for (const value of [0, -1, 1.5, 2, 51]) {
    expect(() =>
      parseBackup(
        json.replace('"unitOverride": 3', '"unitOverride": ' + value),
      ),
    ).toThrow();
  }
});

it("migrates only the chosen test environment and leaves production untouched", async () => {
  const { environments } = await import("../environment");
  const prod = createStore(() => now, environments.prod.dbName);
  const production = await prod.transact(undefined, (s) => {
    s.goals.push({
      ...newGoal(crypto.randomUUID(), now, "daily"),
      title: "Production fixture",
    });
  });
  await seed(environments.test.dbName, data);
  const test = createStore(() => now, environments.test.dbName);
  const migrated = await test.transact();
  expect(migrated.snapshot.version).toBe(9);
  expect(migrated.snapshot.data.goals[0].title).toBe("Lesen");
  expect((await prod.transact()).snapshot).toEqual(production.snapshot);
  test.close();
  prod.close();
});
