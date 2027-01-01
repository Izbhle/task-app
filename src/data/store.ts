import { migrateV1, migrateV2 } from "./migrate";
import { environments, type BackupFormat } from "../environment";
import Dexie, { type Table } from "dexie";
import { z } from "zod";
import { schema, empty, type State } from "../domain/model";
import { RuleError, reconcile } from "../domain/changes";

export type Snapshot = { version: number; data: State };
export type Change = (s: State, now: number) => void;
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const conflict = () => new RuleError("dataConflict");

// Reverse just the affected records so another action can be undone independently.
function inverse(before: State, after: State): Change {
  const ops: Change[] = [];
  function compare<T extends { id: string }>(get: (s: State) => T[]) {
    const left = get(before),
      right = get(after);
    const oldById = new Map(left.map((i) => [i.id, i]));
    const newById = new Map(right.map((i) => [i.id, i]));
    const ids = new Set([...oldById.keys(), ...newById.keys()]);
    for (const id of ids) {
      const old = oldById.get(id),
        changed = newById.get(id);
      if (same(old, changed)) continue;
      ops.push((s) => {
        const list = get(s),
          current = list.find((i) => i.id === id);
        if (!same(current, changed)) throw conflict();
        if (current) list.splice(list.indexOf(current), 1);
        if (old) list.splice(left.indexOf(old), 0, structuredClone(old));
      });
    }
  }
  compare((s) => s.tasks);
  compare((s) => s.goals);
  compare((s) => s.history);
  compare((s) => s.profiles);
  compare((s) => s.places);
  if (!same(before.selected, after.selected))
    ops.push((s) => {
      if (same(s.selected, after.selected)) s.selected = before.selected;
    });
  return (s, now) => {
    for (const op of ops) op(s, now);
  };
}

// Installation progress belongs to the local workspace row, not planner State
// or its portable backup. An existing row without the field predates the tour.
export type OnboardingStatus = "pending" | "completed" | "skipped" | "legacy";
type WorkspaceRow = Snapshot & { id: number; onboarding?: OnboardingStatus };

function onboardingOf(row: WorkspaceRow | undefined): OnboardingStatus {
  if (!row) return "pending";
  return row.onboarding === "pending" ||
    row.onboarding === "completed" ||
    row.onboarding === "skipped"
    ? row.onboarding
    : "legacy";
}

function applyTransaction(
  stored: WorkspaceRow | undefined,
  now: number,
  expected?: number,
  change?: Change,
  undoable = false,
) {
  const version = stored?.version ?? 0;
  if (expected !== undefined && expected !== version) throw conflict();
  const data = stored ? schema.parse(stored.data) : empty(now);
  reconcile(data, now);
  const before = undoable ? structuredClone(data) : null;
  change?.(data, now);
  reconcile(data, now);
  const result = schema.parse(data);
  const dirty = !same(stored?.data, result);
  const snapshot = { version: dirty ? version + 1 : version, data: result };
  return {
    snapshot,
    dirty,
    hadWorkspace: stored !== undefined,
    onboarding: onboardingOf(stored),
    now,
    undo: before ? inverse(before, result) : undefined,
  };
}

// A practice session uses the exact transaction logic, but owns no database,
// serialized backup, browser storage or real workspace reference.
export function createPracticeStore(seed: State, clock: () => number) {
  let stored: WorkspaceRow = {
    id: 1,
    version: 0,
    data: schema.parse(seed),
    onboarding: "legacy",
  };
  return {
    async transact(expected?: number, change?: Change, undoable = false) {
      const result = applyTransaction(
        stored,
        clock(),
        expected,
        change,
        undoable,
      );
      if (result.dirty)
        stored = {
          ...stored,
          ...result.snapshot,
          data: structuredClone(result.snapshot.data),
        };
      return result;
    },
  };
}

export function createStore(
  clock: () => number = Date.now,
  dbName: string = environments.prod.dbName,
) {
  const db = new Dexie(dbName);
  db.version(1).stores({ workspace: "id" });
  for (const [version, migrate] of [
    [2, migrateV1],
    [3, migrateV2],
  ] as const)
    db.version(version)
      .stores({ workspace: "id" })
      .upgrade(async (tx) => {
        const workspace = tx.table("workspace");
        const row = await workspace.get(1);
        if (row)
          await workspace.put({
            ...row,
            version: row.version + 1,
            data: migrate(row.data),
          });
      });
  const table: Table<WorkspaceRow, number> = db.table("workspace");
  async function transact(
    expected?: number,
    change?: Change,
    undoable = false,
  ) {
    return db.transaction("rw", table, async () => {
      const stored = await table.get(1);
      const result = applyTransaction(
        stored,
        clock(),
        expected,
        change,
        undoable,
      );
      if (result.dirty)
        await table.put({
          id: 1,
          ...result.snapshot,
          onboarding: result.onboarding,
        });
      return result;
    });
  }
  async function finishOnboarding(status: "completed" | "skipped") {
    await db.transaction("rw", table, async () => {
      const stored = await table.get(1);
      if (!stored) throw conflict();
      // Replay/skip cannot downgrade another window's completed tour.
      if (onboardingOf(stored) === "completed") return;
      await table.put({ ...stored, onboarding: status });
    });
  }

  return { transact, finishOnboarding, close: () => db.close() };
}
const backup = (format: BackupFormat) =>
  z.strictObject({
    format: z.literal(format),
    version: z.literal(3),
    exportedAt: z.iso.datetime(),
    data: schema,
  });
const readableBackup = (format: BackupFormat) =>
  z.discriminatedUnion("version", [
    backup(format),
    backup(format).extend({
      version: z.literal(2),
      data: z.unknown().transform(migrateV2),
    }),
    backup(format).extend({
      version: z.literal(1),
      data: z.unknown().transform(migrateV1).transform(migrateV2),
    }),
  ]);
export function serialize(
  data: State,
  now: number,
  format: BackupFormat = environments.prod.backupFormat,
) {
  return JSON.stringify(
    backup(format).parse({
      format,
      version: 3,
      exportedAt: new Date(now).toISOString(),
      data,
    }),
    null,
    2,
  );
}
export function parseBackup(
  text: string,
  format: BackupFormat = environments.prod.backupFormat,
) {
  try {
    return readableBackup(format).parse(JSON.parse(text)).data;
  } catch {
    throw new RuleError("invalidBackup");
  }
}
