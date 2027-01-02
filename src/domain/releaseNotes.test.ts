import { expect, it } from "vitest";
import {
  compareVersions,
  releaseNotes,
  notesThrough,
  updateNotes,
  type ReleaseNote,
} from "./releaseNotes";

const note = (version: string, value: string): ReleaseNote => ({
  version,
  changes: { de: [value], en: [value] },
});
const catalog = [
  note("v0.6.0", "new"),
  note("v0.7.0", "future"),
  note("v0.5.2", "fix"),
  { version: "v0.5.3", changes: { de: [], en: [] } },
  note("v0.5.1", "already read"),
];
it("establishes a fresh-install baseline, and only shows current notes for an existing workspace with no known version", () => {
  expect(updateNotes(catalog, "v0.6.0", null, false)).toEqual([]);
  expect(updateNotes(catalog, "v0.6.0", null, true)).toEqual([catalog[0]]);
  expect(updateNotes(catalog, "v0.6.1", null, true)).toEqual([]);
});
it("groups skipped user-facing versions newest first without empty or future entries", () => {
  expect(updateNotes(catalog, "v0.6.0", "v0.5.1", true)).toEqual([
    catalog[0],
    catalog[2],
  ]);
  expect(notesThrough(catalog, "v0.6.0")).toEqual([
    catalog[0],
    catalog[2],
    catalog[4],
  ]);
});
it("does not display repeat, downgrade, unknown running version or empty updates", () => {
  expect(updateNotes(catalog, "v0.6.0", "v0.6.0", true)).toEqual([]);
  expect(updateNotes(catalog, "v0.5.1", "v0.6.0", true)).toEqual([]);
  expect(updateNotes(catalog, "v0.5.3", "v0.5.2", true)).toEqual([]);
  expect(updateNotes(catalog, null, "v0.5.1", true)).toEqual([]);
  expect(updateNotes(catalog, "v0.5.0-rc.1", "v0.4.4", true)).toEqual([]);
  expect(compareVersions("v0.10.0", "v0.9.9")).toBeGreaterThan(0);
  expect(
    compareVersions("v0.9007199254740993.0", "v0.9007199254740992.0"),
  ).toBeGreaterThan(0);
});
it("keeps the canonical user-facing catalog unique, nonempty and aligned in both languages", () => {
  expect(new Set(releaseNotes.map((n) => n.version)).size).toBe(
    releaseNotes.length,
  );
  for (const note of releaseNotes) {
    expect(note.version).toMatch(
      /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/,
    );
    expect(note.changes.de.length).toBeGreaterThan(0);
    expect(note.changes.de).toHaveLength(note.changes.en.length);
    for (const text of [...note.changes.de, ...note.changes.en])
      expect(text.trim()).not.toBe("");
  }
});

it("retains the delivered onboarding and naming notes plus the guided transition improvement after the test-only candidate", () => {
  const notes = updateNotes(releaseNotes, "v0.8.1", "v0.7.5", true);
  expect(notes.map((note) => note.version)).toEqual(["v0.8.1", "v0.8.0"]);
  expect(notes[0].changes.de.join(" ")).toContain("markiert den nächsten Tab");
  expect(notes[0].changes.en.join(" ")).toContain("highlights the next tab");
  expect(notes[1].changes.de.join(" ")).toContain("Klarere Bezeichnungen");
  expect(notes[1].changes.en.join(" ")).toContain("Clearer labels");
});

it("includes the final pulse and single completion action along with the actual delivered onboarding and naming history", () => {
  const notes = updateNotes(releaseNotes, "v0.8.2", "v0.7.5", true);
  expect(notes.map((note) => note.version)).toEqual([
    "v0.8.2",
    "v0.8.1",
    "v0.8.0",
  ]);
  expect(notes[0].changes.de.join(" ")).toContain("pulsieren sanft");
  expect(notes[0].changes.en.join(" ")).toContain("one clear Finish action");
  expect(notes[1].changes.en.join(" ")).toContain(
    "Select the highlighted control",
  );
  expect(notes[2].changes.en.join(" ")).toContain("Clearer labels");
});

it("shows the approved icon note only for the new version", () => {
  const notes = updateNotes(releaseNotes, "v0.8.3", "v0.8.2", true);
  expect(notes.map((note) => note.version)).toEqual(["v0.8.3"]);
  expect(notes[0].changes.en[0]).toContain("new app icon");
  expect(notes[0].changes.de[0]).toContain("neues App-Symbol");
});

it("lists only the new palette note since the logo release", () => {
  const notes = updateNotes(releaseNotes, "v0.8.4", "v0.8.3", true);
  expect(notes.map((note) => note.version)).toEqual(["v0.8.4"]);
  expect(notes[0].changes.en[0]).toContain("quieter light and dark palette");
});

it("carries the genuine palette changes through the corrective regular candidate", () => {
  const notes = updateNotes(releaseNotes, "v0.8.5", "v0.8.3", true);
  expect(notes.map((note) => note.version)).toEqual(["v0.8.4"]);
  expect(notes[0].changes.en[0]).toContain("quieter light and dark palette");
  expect(notes[0].changes.de[0]).toContain("ruhigeres Farbschema");
});

it("describes the delivered installed iOS pill-shaped tab bar since the approved palette", () => {
  const notes = updateNotes(releaseNotes, "v0.8.7", "v0.8.5", true);
  expect(notes.map((note) => note.version)).toEqual(["v0.8.7"]);
  expect(notes[0].changes.en[0]).toContain("installed on the iOS Home Screen");
  expect(notes[0].changes.en[0]).toContain("pill-shaped");
  expect(notes[0].changes.de[0]).toContain("iOS-Home-Bildschirm");
});

it("describes the copper goal accent in both languages for the combined next version", () => {
  const notes = updateNotes(releaseNotes, "v0.8.9", "v0.8.8", true);
  expect(notes.map((note) => note.version)).toEqual(["v0.8.9"]);
  expect(notes[0].changes.en.join(" ")).toContain("copper-orange");
  expect(notes[0].changes.de.join(" ")).toContain("Kupferorange");
  expect(notes[0].changes.de.join(" ")).toContain(
    "an beiden Enden vollständig gerundet",
  );
  expect(notes[0].changes.en.join(" ")).toContain(
    "selected tab now has fully rounded ends",
  );
  expect(notes[0].changes.en.join(" ")).toContain("required iOS permission");
  expect(notes[0].changes.de.join(" ")).toContain("nötigen iOS-Berechtigung");
  expect(notes[0].changes.en.join(" ")).toContain("exact task name");
  expect(notes[0].changes.de.join(" ")).toContain(
    "Namen der nächsten passenden Aufgabe",
  );
});

it("explains the inactive matching task action in the next version", () => {
  const notes = updateNotes(releaseNotes, "v0.9.0", "v0.8.9", true);
  expect(notes.map((note) => note.version)).toEqual(["v0.9.0"]);
  expect(notes[0].changes.en.join(" ")).toContain("action is disabled");
  expect(notes[0].changes.de.join(" ")).toContain("inaktiven Schaltfläche");
  expect(notes[0].changes.de.join(" ")).toContain(
    "hervorgehobenen echten Eingaben",
  );
  expect(notes[0].changes.en.join(" ")).toContain("highlighted real controls");
});
