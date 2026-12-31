import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { createStore, parseBackup, serialize } from "./store";
import { newTicket, newGoal } from "../domain/model";
import { draw } from "../domain/schedule";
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
