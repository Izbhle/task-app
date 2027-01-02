import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const row = async (page: Page, database = "izbhle-task-app") =>
  page.evaluate(
    (name) =>
      new Promise<{
        data: unknown;
        version: number;
        onboarding?: string;
      }>((resolve, reject) => {
        const open = indexedDB.open(name);
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction("workspace");
          const get = tx.objectStore("workspace").get(1);
          get.onerror = () => reject(get.error);
          get.onsuccess = () => resolve(get.result);
          tx.oncomplete = () => db.close();
        };
      }),
    database,
  );

const labels = {
  de: {
    welcome: "Willkommen!",
    start: "Einführung starten",
    skip: "Einführung überspringen",
    exit: "Übung beenden",
    restart: "Übung neu starten",
    finish: "Einführung abschließen",
    goals: "Vorsätze",
    now: "Aktuell",
    pool: "Aufgabenpool",
    archive: "Archiv",
    settings: "Einstellungen",
    back: "Zurück zum Board",
    replay: "Einführung wiederholen",
    progress: "Fortschritt der Einführung",
    title: "Titel",
    daily: "Wöchentlich",
    target: "Wochenziel als Standard",
    count: "Standardziel (Anzahl)",
    newGoal: "Neuer Vorsatz",
    unit: "Einheit abgeschlossen",
    save: "Speichern",
    cancel: "Abbrechen",
    place: "Orte",
    window: "Zeitfenster",
    addPlace: "+ Ort hinzufügen",
    addWindow: "+ Zeitfenster hinzufügen",
    name: "Name",
    allDay: "Ganztägig",
    startTime: "Beginn",
    task: "Neue Aufgabe",
    more: "Weitere Optionen",
    plan: "Zum Aufgabenpool hinzufügen",
    match: "Passende Aufgabe finden",
    accept: "„Practice task“ übernehmen",
    complete: "Abschließen",
    export: "Daten exportieren",
    language: "Sprache",
    badge: "Kritische Aufgaben am App-Symbol anzeigen",
    offline: "Offline verfügbar",
  },
  en: {
    welcome: "Welcome!",
    start: "Start the tour",
    skip: "Skip the tour",
    exit: "Exit practice",
    restart: "Restart practice",
    finish: "Finish the tour",
    goals: "Goals",
    now: "Now",
    pool: "Task pool",
    archive: "Archive",
    settings: "Settings",
    back: "Back to board",
    replay: "Replay the tour",
    progress: "Tour progress",
    title: "Title",
    daily: "Daily",
    target: "Default daily target",
    count: "Default target (count)",
    newGoal: "New goal",
    unit: "Complete unit",
    save: "Save",
    cancel: "Cancel",
    place: "Places",
    window: "Time windows",
    addPlace: "+ Add place",
    addWindow: "+ Add time window",
    name: "Name",
    allDay: "All day",
    startTime: "Start",
    task: "New task",
    more: "More options",
    plan: "Add to task pool",
    match: "Find a matching task",
    accept: "Add “Practice task”",
    complete: "Complete",
    export: "Export data",
    language: "Language",
    badge: "Show critical tasks on the app icon",
    offline: "Available offline",
  },
} as const;

for (const language of ["de", "en"] as const) {
  test(`granular ${language} actual goal-first practice, task contexts, archive and isolation`, async ({
    page,
    context,
  }) => {
    test.setTimeout(90000);
    const t = labels[language];
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({
      colorScheme: language === "de" ? "dark" : "light",
    });
    await context.addInitScript(() => {
      const badgeCalls: string[] = [];
      Object.defineProperty(globalThis, "__tourBadgeCalls", {
        value: badgeCalls,
      });
      Object.defineProperty(globalThis, "Notification", {
        configurable: true,
        value: {
          permission: "granted",
          requestPermission: async () => {
            badgeCalls.push("request");
            return "granted";
          },
        },
      });
      Object.defineProperty(navigator, "setAppBadge", {
        configurable: true,
        value: async () => badgeCalls.push("set"),
      });
      Object.defineProperty(navigator, "clearAppBadge", {
        configurable: true,
        value: async () => badgeCalls.push("clear"),
      });
    });
    const badgeCalls = () =>
      page.evaluate(() =>
        (
          globalThis as typeof globalThis & { __tourBadgeCalls: string[] }
        ).__tourBadgeCalls.slice(),
      );
    await page.goto("./");
    await expect(page.getByRole("dialog")).toHaveAccessibleName(
      labels.de.welcome,
    );
    if (language === "en")
      await page
        .getByRole("combobox", { name: labels.de.language })
        .selectOption("en");
    const before = await row(page);
    await expect.poll(badgeCalls).toEqual(["clear"]);
    const beforeBadges = await badgeCalls();
    await button(page, t.start).click();
    const step = async (id: string) => {
      await expect(page.locator("[data-tour-step]")).toHaveAttribute(
        "data-tour-step",
        id,
      );
      await expect(page.locator("[data-tour-target]")).toHaveCount(1);
      await expect(
        page.getByRole("progressbar", { name: t.progress }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: /^(Weiter|Next|Continue)$/ }),
      ).toHaveCount(0);
    };
    const click = async (id: string, name: string) => {
      await step(id);
      const target = button(page, name);
      await expect(target).toHaveAttribute("data-tour-target", id);
      await target.click();
    };
    const pick = async (id: string, label: string, option: string) => {
      await step(id);
      await page
        .getByRole("dialog")
        .getByRole("combobox", { name: label })
        .click();
      await page.getByRole("option", { name: option }).click();
      await page.keyboard.press("Escape");
    };
    await step("goalNav");
    await button(page, t.archive).click(); // unrelated navigation is not progress
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "goalNav",
    );
    await click("goalNav", t.goals);
    await click("goalNew", t.newGoal);
    await step("goalTitle");
    await button(page, t.cancel).click(); // cancel recovers opening step, no phantom commit
    await click("goalNew", t.newGoal);
    await step("goalTitle");
    await page.getByLabel(t.title, { exact: true }).fill("Practice goal");
    await step("goalRepeat");
    await button(page, t.daily).click();
    await step("goalTarget");
    await page.getByLabel(t.target, { exact: true }).fill("Read");
    await step("goalCount");
    await page.getByLabel(t.count, { exact: true }).selectOption("3");
    await click("goalSave", t.save);
    await click("nowGoal", t.now);
    await step("goalOpen");
    await page.getByRole("button", { name: /Practice goal/ }).click();
    await click("goalUnit", t.unit);
    await expect(
      page.getByText(language === "de" ? "1 von 3 Einheiten" : "1 of 3 units"),
    ).toBeVisible();
    await click("poolNav", t.pool);
    await click("settingsOpen", t.settings);
    await expect(button(page, t.export)).toBeDisabled();
    await expect(
      page.getByRole("combobox", { name: t.language }),
    ).toBeDisabled();
    await expect(page.getByRole("switch", { name: t.badge })).toBeDisabled();
    await click("placeNew", t.addPlace);
    await step("placeEdit");
    await page.getByLabel(t.name, { exact: true }).fill("Practice place");
    await click("placeEdit", t.save);
    await click("windowNew", t.addWindow);
    await step("windowEdit");
    await page.getByLabel(t.name, { exact: true }).fill("Practice window");
    await page.getByText(t.allDay, { exact: true }).click();
    await expect(
      page.getByRole("switch", { name: t.allDay }),
    ).not.toBeChecked();
    const starts = page.getByLabel(t.startTime, { exact: true });
    await starts.fill("13:00");
    await starts.blur();
    await expect(button(page, t.save)).toBeDisabled();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "windowEdit",
    );
    await expect(
      page.getByText(
        language === "de"
          ? /Die Übung spielt heute um 12 Uhr/
          : /Practice takes place today at noon/,
      ),
    ).toBeVisible();
    await starts.fill("08:00");
    await starts.blur();
    await click("windowEdit", t.save);
    await click("poolReturn", t.back);
    await click("taskNew", t.task);
    await step("taskTitle");
    await page.getByLabel(t.title, { exact: true }).fill("Practice task");
    await click("taskDetails", t.more);
    await pick("taskPlaces", t.place, "Practice place");
    await pick("taskWindows", t.window, "Practice window");
    await click("taskSave", t.plan);
    await click("nowTask", t.now);
    await click("drawOpen", t.match);
    await pick("drawPlaces", t.place, "Practice place");
    // A real deselection may remove the candidate before confirmation; recover
    // to the place picker, then accept the tracked task without resetting the guide.
    await pick("drawAccept", t.place, "Practice place");
    await step("drawPlaces");
    await expect(button(page, t.accept)).toHaveCount(0);
    await pick("drawPlaces", t.place, "Practice place");
    if (language === "en") {
      // Two discrete assistive activations in one turn, before the first
      // transaction settles. The second must not release its pending guard.
      await step("drawAccept");
      const action = button(page, t.accept);
      await expect(action).toHaveAttribute("data-tour-target", "drawAccept");
      await action.evaluate((element: HTMLButtonElement) => {
        element.click();
        element.click();
      });
    } else await click("drawAccept", t.accept);
    await step("taskOpen");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: /Practice task/ }).click();
    await click("taskComplete", t.complete);
    await click("archiveNav", t.archive);
    await step("archiveOpen");
    await page.getByRole("button", { name: /Practice task/ }).click();
    await step("finish");
    await expect(
      page.getByRole("progressbar", { name: t.progress }),
    ).toHaveAttribute("aria-valuenow", "100");
    expect(await row(page)).toEqual(before);
    expect(await badgeCalls()).toEqual(beforeBadges);
    await expect(button(page, t.exit)).toHaveCount(0);
    await expect(button(page, t.restart)).toHaveCount(0);
    await click("finish", t.finish);
    await expect(
      page.getByRole("heading", { name: t.now, level: 1 }),
    ).toBeFocused();
    expect(await row(page)).toEqual({ ...before, onboarding: "completed" });
    await button(page, t.pool).click();
    await expect(page.getByText("Practice task", { exact: true })).toHaveCount(
      0,
    );
    await button(page, t.settings).click();
    await expect(page.getByText("Practice place", { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByText(t.offline)).toBeVisible();
    await context.setOffline(true);
    await button(page, t.replay).click();
    await click("goalNav", t.goals);
    await click("goalNew", t.newGoal);
    await step("goalTitle");
    await page.getByLabel(t.title, { exact: true }).fill("Discard this draft");
    await button(page, t.exit).click();
    await expect(
      page.getByRole("heading", { name: t.settings, level: 1 }),
    ).toBeVisible();
    expect(await row(page)).toEqual({ ...before, onboarding: "completed" });
    expect(await badgeCalls()).toEqual(beforeBadges);
  });
}

test("interrupted or skipped first tour is independent of the other environment; legacy workspaces stay quiet", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect(page.getByRole("dialog")).toHaveAccessibleName("Willkommen!");
  await button(page, "Einführung starten").click();
  await expect(page.locator("[data-tour-step]")).toHaveAttribute(
    "data-tour-step",
    "goalNav",
  );
  await expect(
    page.getByRole("heading", { name: "Aktuell", level: 1 }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveAccessibleName("Willkommen!");
  await button(page, "Einführung überspringen").click();
  await expect(
    page.getByRole("heading", { name: "Aktuell", level: 1 }),
  ).toBeFocused();
  expect((await row(page)).onboarding).toBe("skipped");

  const candidate = await context.newPage();
  await candidate.goto("./test/");
  await expect(candidate.getByRole("dialog")).toHaveAccessibleName(
    "Willkommen!",
  );
  expect((await row(candidate, "izbhle-task-app-test")).onboarding).toBe(
    "pending",
  );
  await button(candidate, "Einführung überspringen").click();
  expect((await row(candidate, "izbhle-task-app-test")).onboarding).toBe(
    "skipped",
  );
  await candidate.close();

  // Model an installation from before onboarding. Keep an actual saved task.
  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill("Existing task");
  await button(page, "Zum Aufgabenpool hinzufügen").click();
  await expect(page.getByText("Existing task", { exact: true })).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("izbhle-task-app");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const transaction = db.transaction("workspace", "readwrite");
          const table = transaction.objectStore("workspace");
          const get = table.get(1);
          get.onsuccess = () => {
            delete get.result.onboarding;
            table.put(get.result);
          };
          transaction.onerror = () => reject(transaction.error);
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
  );
  const existing = await row(page);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Aktuell", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button(page, "Aufgabenpool").click();
  await expect(page.getByText("Existing task", { exact: true })).toBeVisible();
  await button(page, "Einstellungen").click();
  await button(page, "Einführung wiederholen").click();
  await expect(page.locator("[data-tour-step]")).toHaveAttribute(
    "data-tour-step",
    "goalNav",
  );
  await expect(page.getByText("Existing task", { exact: true })).toHaveCount(0);
  await button(page, "Übung beenden").click();
  await expect(
    page.getByRole("heading", { name: "Einstellungen", level: 1 }),
  ).toBeVisible();
  expect(await row(page)).toEqual({ ...existing, onboarding: "skipped" });
  await button(page, "Zurück zum Board").click();
  await expect(page.getByText("Existing task", { exact: true })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`actual tour target pulses in ${colorScheme} without navigation timer`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("./");
    await button(page, "Einführung starten").click();
    const target = button(page, "Vorsätze");
    await expect(target).toHaveAttribute("data-tour-target", "goalNav");
    await expect(target).toBeFocused();
    await expect(target).toHaveCSS("animation-name", "none");
    await expect(target).toHaveCSS("outline-width", "3px");
    await page.emulateMedia({ colorScheme, reducedMotion: "no-preference" });
    await expect(target).toHaveCSS("animation-name", "tour-destination-pulse");
    await expect(target).toHaveCSS("animation-iteration-count", "3");
    const measured = await target.evaluate((element) => {
      const pulse = element
        .getAnimations()
        .find(
          (animation) =>
            animation instanceof CSSAnimation &&
            animation.animationName === "tour-destination-pulse",
        );
      if (!pulse) throw new Error("Missing actual destination animation");
      const sample = () => {
        const { x, y, width, height } = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          box: [x, y, width, height],
          offset: Number.parseFloat(style.outlineOffset),
          color: style.outlineColor,
          opacity: style.opacity,
        };
      };
      const duration = Number(pulse.effect?.getTiming().duration);
      pulse.pause();
      pulse.currentTime = 0;
      const start = sample();
      pulse.currentTime = duration / 2;
      const middle = sample();
      pulse.finish();
      const end = sample();
      return { duration, start, middle, end };
    });
    expect(measured.duration).toBe(1400);
    expect(measured.start.offset).toBeCloseTo(-3);
    expect(measured.middle.offset).toBeLessThan(-5);
    expect(measured.end.offset).toBeCloseTo(-3);
    expect(measured.middle.color).toBe(measured.start.color);
    expect(measured.end.color).toBe(measured.start.color);
    expect(measured.middle.opacity).toBe(measured.start.opacity);
    expect(measured.middle.box).toEqual(measured.start.box);
    expect(measured.end.box).toEqual(measured.start.box);
    await expect(
      page.getByRole("heading", { name: "Aktuell", level: 1 }),
    ).toBeVisible();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "goalNav",
    );
    await target.press("Enter");
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "goalNew",
    );
    await expect(target).not.toHaveAttribute("data-tour-target", /./);
    await button(page, "Übung neu starten").click();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "goalNav",
    );
    await button(page, "Übung beenden").click();
    await expect(page.locator("[data-tour-target]")).toHaveCount(0);
  });
}
