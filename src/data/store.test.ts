import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { createStore, parseBackup, serialize } from "./store";
import { newTicket, newGoal } from "../domain/model";
import { draw, confirmDraw, previewDraw } from "../domain/schedule";
import { endTask, saveTicket, replaceLinks } from "../domain/changes";

const now = Date.parse("2027-01-06T16:00:00Z");
const id = "c97863d8-f034-4bf0-b4db-b818163419d8";
const t = { ...newTicket(id, now), title: "Titel" };
it("T01/T08 serializes simultaneous draws and rejects stale windows", async () => {
  const db = createStore(() => now, "parallel");
  const { snapshot } = await db.transact(0, (s) => {
    saveTicket(s, t, now);
    saveTicket(s, { ...t, id: crypto.randomUUID() }, now);
  });
  expect(snapshot.data.tasks[0]).toMatchObject({
    priority: "Normal",
    important: false,
    profiles: [],
    places: [],
    due: null,
  });
  const take = () => db.transact(snapshot.version, (s, n) => draw(s, [], n));
  const results = await Promise.allSettled([take(), take()]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  db.close();
  const reopened = createStore(() => now, "parallel");
  expect(
    (await reopened.transact()).snapshot.data.tasks.filter((i) => i.accepted),
  ).toHaveLength(1);
  reopened.close();
});
it("T10/T16 restores the previous record and reapplies expiry after undo", async () => {
  let clock = now;
  const db = createStore(() => clock, "undo");
  await db.transact(0, (s) =>
    saveTicket(s, { ...t, due: now + 1000, notes: "<b>Hallo</b>" }, now, true),
  );
  const cancel = () =>
    db.transact(
      undefined,
      (s) => endTask(s, s.tasks[0], "Abgebrochen", now),
      true,
    );
  const { undo } = await cancel();
  const result = await db.transact(undefined, undo);
  expect(result.snapshot.data.tasks[0]).toMatchObject({
    accepted: now,
    notes: "<b>Hallo</b>",
  });
  expect(result.snapshot.data.history).toHaveLength(0);
  const second = await cancel();
  clock += 1000;
  const expired = await db.transact(undefined, second.undo);
  expect(expired.snapshot.data.history).toMatchObject([
    { status: "Abgelaufen", ended: clock },
  ]);
  db.close();
});
it("T17 round trips a full snapshot and rolls back invalid writes", async () => {
  const db = createStore(() => now, "backup");
  const { snapshot } = await db.transact(0, (s) => {
    saveTicket(s, t, now);
    s.goals.push({
      ...newGoal(crypto.randomUUID(), now),
      title: "Lesen",
      override: "Ein Kapitel",
    });
  });
  const json = serialize(snapshot.data, now);
  expect(parseBackup(json)).toEqual(snapshot.data);
  for (const bad of [
    "{",
    json.replace('"version": 3', '"version": 4'),
    json.replace('"places": []', '"places": ["' + id + '"]'),
    json.replace("Normal", "Invalid"),
  ]) {
    expect(() => parseBackup(bad)).toThrow();
  }
  await expect(
    db.transact(snapshot.version, (s) => {
      s.tasks = [];
      s.selected = [id];
    }),
  ).rejects.toThrow();
  expect((await db.transact()).snapshot).toEqual(snapshot);
  db.close();
});
it("T15 undo restores location links, selection and rank alongside later edits", async () => {
  const db = createStore(() => now, "locations");
  const office = crypto.randomUUID();
  await db.transact(0, (s) => {
    s.places.push({ id: office, name: "Büro" });
    s.selected = [office];
    saveTicket(s, { ...t, places: [office] }, now);
  });
  const { undo } = await db.transact(
    1,
    (s) => replaceLinks(s, "places", office, ""),
    true,
  );
  await db.transact(2, (s) =>
    saveTicket(s, { ...t, id: crypto.randomUUID(), title: "Neu" }, now),
  );
  const { snapshot } = await db.transact(3, undo);
  expect(snapshot.data.selected).toEqual([office]);
  expect(snapshot.data.tasks).toMatchObject([
    { rank: 0, places: [office] },
    { title: "Neu", rank: 1 },
  ]);
  db.close();
});

it("isolates environment stores and rejects cross-environment backups", async () => {
  const { environments } = await import("../environment");
  const prod = createStore(() => now, environments.prod.dbName);
  const test = createStore(() => now, environments.test.dbName);
  const production = await prod.transact(undefined, (s) =>
    saveTicket(s, t, now),
  );
  expect((await test.transact()).snapshot.data.tasks).toHaveLength(0);
  const sample = await test.transact(undefined, (s) =>
    saveTicket(s, { ...t, title: "Synthetic sample" }, now),
  );
  expect((await prod.transact()).snapshot).toEqual(production.snapshot);
  const prodBackup = serialize(
    production.snapshot.data,
    now,
    environments.prod.backupFormat,
  );
  const testBackup = serialize(
    sample.snapshot.data,
    now,
    environments.test.backupFormat,
  );
  expect(() =>
    parseBackup(prodBackup, environments.test.backupFormat),
  ).toThrow();
  expect(() =>
    parseBackup(testBackup, environments.prod.backupFormat),
  ).toThrow();
  expect(parseBackup(testBackup, environments.test.backupFormat)).toEqual(
    sample.snapshot.data,
  );
  prod.close();
  test.close();
});

it("reports whether the workspace already existed before its first transaction, including empty workspaces", async () => {
  const db = createStore(() => now, "whats-new-existing");
  expect((await db.transact()).hadWorkspace).toBe(false);
  db.close();
  const reopened = createStore(() => now, "whats-new-existing");
  expect((await reopened.transact()).hadWorkspace).toBe(true);
  reopened.close();
  const independent = createStore(() => now, "whats-new-independent");
  expect((await independent.transact()).hadWorkspace).toBe(false);
  independent.close();
});

it("records first-run pending atomically, persists completion across reload and never puts it in a backup", async () => {
  const db = createStore(() => now, "onboarding");
  const first = await db.transact();
  expect(first.onboarding).toBe("pending");
  db.close();
  const reopened = createStore(() => now, "onboarding");
  expect((await reopened.transact()).onboarding).toBe("pending");
  await reopened.finishOnboarding("completed");
  await reopened.finishOnboarding("skipped");
  const result = await reopened.transact();
  expect(result.onboarding).toBe("completed");
  expect(result.snapshot).toEqual(first.snapshot);
  const backup = serialize(result.snapshot.data, now);
  expect(backup).not.toContain("onboarding");
  expect(parseBackup(backup)).toEqual(first.snapshot.data);
  reopened.close();
  const other = createStore(() => now, "onboarding-other");
  expect((await other.transact()).onboarding).toBe("pending");
  other.close();
});

it("uses the same validation, stale-write and undo rules in practice without affecting real storage", async () => {
  const { createPracticeStore } = await import("./store");
  const db = createStore(() => now, "practice-real");
  const real = await db.transact(0, (s) => saveTicket(s, t, now));
  const practice = createPracticeStore(real.snapshot.data, () => now);
  const initial = await practice.transact();
  const { snapshot, undo } = await practice.transact(
    initial.snapshot.version,
    (s, n) => draw(s, [], n),
    true,
  );
  expect(snapshot.data.tasks[0].accepted).toBe(now);
  await expect(
    practice.transact(initial.snapshot.version, () => {}),
  ).rejects.toThrow();
  await expect(
    practice.transact(snapshot.version, (s) => {
      s.selected = [crypto.randomUUID()];
    }),
  ).rejects.toThrow();
  expect((await practice.transact()).snapshot).toEqual(snapshot);
  const reversed = await practice.transact(snapshot.version, undo);
  expect(reversed.snapshot.data).toEqual(initial.snapshot.data);
  // Returned snapshots are not references into the private practice store.
  reversed.snapshot.data.tasks[0].title = "Mutated externally";
  expect((await practice.transact()).snapshot.data).toEqual(
    initial.snapshot.data,
  );
  expect((await db.transact()).snapshot).toEqual(real.snapshot);
  db.close();
});

it("named candidate transaction safely rejects expiry and workspace revision changes", async () => {
  let clock = now;
  const db = createStore(() => clock, "named-draw");
  const other = { ...t, id: crypto.randomUUID(), title: "Next" };
  const { snapshot } = await db.transact(0, (s) => {
    saveTicket(s, { ...t, important: true, due: now + 1000 }, now);
    saveTicket(s, other, now);
  });
  const expected = previewDraw(snapshot.data, [], now).candidate;
  expect(expected?.id).toBe(t.id);
  clock += 1000;
  let outcome: string | undefined;
  const refreshed = await db.transact(snapshot.version, (s, n) => {
    outcome = confirmDraw(s, [], n, expected).outcome;
  });
  expect(outcome).toBe("stale");
  expect(refreshed.snapshot.data.tasks[0].accepted).toBeNull();
  const next = previewDraw(refreshed.snapshot.data, [], clock).candidate;
  expect(next?.id).toBe(other.id);
  await db.transact(refreshed.snapshot.version, (s) => {
    s.tasks[0].title = "Renamed";
  });
  await expect(
    db.transact(refreshed.snapshot.version, (s, n) =>
      confirmDraw(s, [], n, next),
    ),
  ).rejects.toThrow();
  const renamed = await db.transact();
  expect(renamed.snapshot.data.tasks[0].accepted).toBeNull();
  expect(confirmDraw(renamed.snapshot.data, [], clock, next)).toEqual({
    outcome: "stale",
  });
  db.close();
});
