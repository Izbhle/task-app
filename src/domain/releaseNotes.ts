import type { Language } from "../i18n/locale";

export type ReleaseNote = {
  version: string;
  changes: Record<Language, readonly string[]>;
};

// Canonical user-facing notes. Add entries for feature releases, not internal
// changes; keep both languages together and preserve existing versions.
export const releaseNotes: readonly ReleaseNote[] = [
  {
    version: "v0.9.0",
    changes: {
      de: [
        "Die Aufgabensuche zeigt direkt auf der inaktiven Schaltfläche, wenn keine passende Aufgabe verfügbar ist.",
        "Die Einführung führt dich mit kurzen Hinweisen und hervorgehobenen echten Eingaben durch Vorsätze, Aufgaben, Orte, Zeitfenster und Archiv.",
      ],
      en: [
        "The matching-task action is disabled and tells you when no task is available.",
        "The tour now guides you through goals, tasks, places, time windows and Archive using short cues and highlighted real controls.",
      ],
    },
  },
  {
    version: "v0.8.9",
    changes: {
      de: [
        "Vorsätze, ihre Fortschrittsanzeige und zugehörige Aktionen verwenden jetzt ein warmes, dezentes Kupferorange statt Violett.",
        "In der installierten iOS-App ist auch der ausgewählte Tab an beiden Enden vollständig gerundet.",
        "Hinweiszahlen für kritische Aufgaben am App-Symbol lassen sich in den Einstellungen mit der nötigen iOS-Berechtigung aktivieren.",
        "Die Aufgabensuche zeigt den Namen der nächsten passenden Aufgabe direkt auf der Schaltfläche. Kürzere Texte erleichtern die Orientierung.",
      ],
      en: [
        "Goals, their progress and related actions now use restrained warm copper-orange instead of purple.",
        "In the installed iOS app, the selected tab now has fully rounded ends too.",
        "Enable critical-task badges on the app icon in Settings with the required iOS permission.",
        "The matching-task button shows the exact task name before adding it. Shorter text makes the app easier to navigate.",
      ],
    },
  },
  {
    version: "v0.8.7",
    changes: {
      de: [
        "Auf dem iOS-Home-Bildschirm hat die installierte App eine dezent eingerückte Tab-Leiste mit vollständig runden Enden. Bei sehr schmalen Ansichten bleibt die bisherige Leiste erhalten.",
      ],
      en: [
        "When installed on the iOS Home Screen, the app has a subtly inset, pill-shaped tab bar. Very narrow views keep the existing bar.",
      ],
    },
  },
  {
    version: "v0.8.4",
    changes: {
      de: [
        "Ein ruhigeres Farbschema mit neutralen Flächen und gezielten Akzenten macht Aufgaben, Vorsätze und Eingaben im hellen und dunklen Design übersichtlicher.",
      ],
      en: [
        "A quieter light and dark palette uses neutral surfaces and purposeful accents to make tasks, goals and forms easier to distinguish.",
      ],
    },
  },
  {
    version: "v0.8.3",
    changes: {
      de: [
        "Ein neues App-Symbol verbindet Aufgaben und wiederkehrende Vorsätze; das Browser-Symbol passt sich dem hellen und dunklen Design an.",
      ],
      en: [
        "A new app icon brings tasks and recurring goals together, with a browser icon that adapts to light and dark appearance.",
      ],
    },
  },
  {
    version: "v0.8.2",
    changes: {
      de: [
        "Markierte Navigationsschaltflächen in der Einführung pulsieren sanft, sofern reduzierte Bewegung nicht aktiviert ist. Im letzten Schritt gibt es nur noch eine Schaltfläche zum Abschließen.",
      ],
      en: [
        "Highlighted destinations in the tour gently pulse unless reduced motion is enabled. The last step has one clear Finish action.",
      ],
    },
  },
  {
    version: "v0.8.1",
    changes: {
      de: [
        "Die Einführung markiert den nächsten Tab oder das Einstellungs-Zahnrad. Wähle die markierte Schaltfläche, um den Wechsel selbst auszuführen.",
      ],
      en: [
        "The tour highlights the next tab or Settings gear. Select the highlighted control to make the transition yourself.",
      ],
    },
  },
  {
    version: "v0.8.0",
    changes: {
      de: [
        "Eine interaktive Einführung führt dich mit Übungsdaten durch Aufgabenpool, Aktuell, Vorsätze, Archiv und Einstellungen. Du kannst sie jederzeit wiederholen, ohne eigene Daten zu verändern.",
        "Klarere Bezeichnungen machen sichtbar, wann eine Aufgabe ausgewählt, verschoben oder direkt erstellt wird und wie die Zielanzahl deiner Vorsätze funktioniert.",
      ],
      en: [
        "An interactive tour guides you through Task pool, Now, Goals, Archive and Settings with practice data. Replay it any time without changing your own data.",
        "Clearer labels explain when a task is selected, moved or created directly, and how recurring goal target counts work.",
      ],
    },
  },
  {
    version: "v0.7.4",
    changes: {
      de: [
        "Der Einheitenzähler verwendet jetzt das Farbschema der übrigen Eingabefelder. Die native Zahlenauswahl bleibt unverändert.",
      ],
      en: [
        "The unit counter now matches the colors of the other form inputs. The native number picker remains unchanged.",
      ],
    },
  },
  {
    version: "v0.7.3",
    changes: {
      de: [
        "Der Einheitenzähler verwendet jetzt auch beim Einstellen der Anzahl die Farben der Vorsätze im hellen und dunklen Design.",
      ],
      en: [
        "The unit counter now uses the goal colors when adjusting the count in both light and dark themes.",
      ],
    },
  },
  {
    version: "v0.7.2",
    changes: {
      de: [
        "Meldungen schweben wieder über der Ansicht. Mehrere Hinweise bleiben sichtbar und blenden unabhängig voneinander aus.",
      ],
      en: [
        "Notifications float above the view again. Several messages stay visible and fade independently.",
      ],
    },
  },
  {
    version: "v0.7.1",
    changes: {
      de: [
        "Meldungen passen sich dem hellen und dunklen Design an und bleiben auch bei mehreren Hinweisen lesbar.",
      ],
      en: [
        "Notifications match the light and dark themes and stay readable when several appear together.",
      ],
    },
  },
  {
    version: "v0.7.0",
    changes: {
      de: [
        "Die App aktualisiert sich automatisch, sobald keine Eingaben oder laufenden Änderungen verloren gehen. Offene Bearbeitungen bleiben geschützt.",
      ],
      en: [
        "The app updates automatically when no input or pending changes could be lost. Open edits stay protected.",
      ],
    },
  },
  {
    version: "v0.6.0",
    changes: {
      de: [
        "Nach einem Update siehst du die wichtigsten Änderungen seit deiner zuletzt verwendeten Version. Du kannst sie jederzeit in den Einstellungen erneut öffnen.",
      ],
      en: [
        "After an update, see the important changes since your last used version. Reopen the notes any time in Settings.",
      ],
    },
  },
];

const versionPattern = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
export function isVersion(value: string | null): value is string {
  return value !== null && versionPattern.test(value);
}
export function compareVersions(a: string, b: string): number {
  const x = a.slice(1).split(".");
  const y = b.slice(1).split(".");
  for (let i = 0; i < 3; i++) {
    if (x[i].length !== y[i].length) return x[i].length - y[i].length;
    if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
  }
  return 0;
}

export function notesThrough(
  catalog: readonly ReleaseNote[],
  current: string,
  previous?: string,
): ReleaseNote[] {
  return catalog
    .filter(
      (note) =>
        isVersion(note.version) &&
        compareVersions(note.version, current) <= 0 &&
        (previous === undefined ||
          compareVersions(note.version, previous) > 0) &&
        note.changes.de.length > 0 &&
        note.changes.en.length > 0,
    )
    .sort((a, b) => compareVersions(b.version, a.version));
}

export function updateNotes(
  catalog: readonly ReleaseNote[],
  current: string | null,
  previous: string | null,
  existingWorkspace: boolean,
): ReleaseNote[] {
  if (!isVersion(current)) return [];
  if (!isVersion(previous)) {
    return existingWorkspace
      ? notesThrough(catalog, current).filter(
          (note) => note.version === current,
        )
      : [];
  }
  return compareVersions(current, previous) > 0
    ? notesThrough(catalog, current, previous)
    : [];
}
