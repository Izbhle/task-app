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
    practice: "Übung",
    next: "Weiter",
    back: "Zurück",
    finish: "Einführung abschließen",
    exit: "Übung beenden",
    pool: "Aufgabenpool",
    now: "Aktuell",
    goals: "Vorsätze",
    archive: "Archiv",
    settings: "Einstellungen",
    newTask: "Neue Aufgabe",
    title: "Titel",
    plan: "Zum Aufgabenpool hinzufügen",
    direct: "In „Aktuell“ erstellen",
    newPlace: "+ Ort hinzufügen",
    name: "Name",
    save: "Speichern",
    match: "Passende Aufgabe finden",
    where: "Wo bist du?",
    places: "Orte",
    home: "Zuhause",
    autoAdd: "Passende Aufgabe automatisch übernehmen",
    picked: "Buch zurückgeben",
    water: "Pflanze gießen",
    complete: "Abschließen",
    undo: "Rückgängig",
    newGoal: "Neuer Vorsatz",
    daily: "Täglich",
    count: "Standardziel (Anzahl)",
    currentTarget: "Tagesziel ändern",
    currentCount: "Ziel für diesen Zeitraum (Anzahl)",
    unit: "Einheit abgeschlossen",
    skipPeriod: "Für heute aussetzen",
    archived: "Tasche packen",
    export: "Daten exportieren",
    import: "Daten importieren",
    replay: "Einführung wiederholen",
    backToBoard: "Zurück zum Board",
  },
  en: {
    welcome: "Welcome!",
    start: "Start the tour",
    practice: "Practice",
    next: "Next",
    back: "Back",
    finish: "Finish the tour",
    exit: "Exit practice",
    pool: "Task pool",
    now: "Now",
    goals: "Goals",
    archive: "Archive",
    settings: "Settings",
    newTask: "New task",
    title: "Title",
    plan: "Add to task pool",
    direct: "Create in Now",
    newPlace: "+ Add place",
    name: "Name",
    save: "Save",
    match: "Find a matching task",
    where: "Where are you?",
    places: "Places",
    home: "Home",
    autoAdd: "Auto-add matching task",
    picked: "Return a book",
    water: "Water a plant",
    complete: "Complete",
    undo: "Undo",
    newGoal: "New goal",
    daily: "Daily",
    count: "Default target (count)",
    currentTarget: "Edit daily target",
    currentCount: "Target for this period (count)",
    unit: "Complete unit",
    skipPeriod: "Skip today",
    archived: "Pack a bag",
    export: "Export data",
    import: "Import data",
    replay: "Replay the tour",
    backToBoard: "Back to board",
  },
} as const;

for (const language of ["de", "en"] as const) {
  test(`maintained interactive ${language} journey uses actual screens and discards every practice change`, async ({
    page,
    context,
  }) => {
    test.setTimeout(60000);
    const t = labels[language];
    // Provide the real capability in either browser so practice's suppression,
    // rather than browser support, is the reason badge controls are disabled.
    await context.addInitScript(() => {
      const badgeCalls: string[] = [];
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
      Object.defineProperty(globalThis, "__tourBadgeCalls", {
        value: badgeCalls,
      });
      Object.defineProperty(navigator, "setAppBadge", {
        configurable: true,
        value: async () => {
          badgeCalls.push("set");
        },
      });
      Object.defineProperty(navigator, "clearAppBadge", {
        configurable: true,
        value: async () => {
          badgeCalls.push("clear");
        },
      });
    });
    const badgeCalls = () =>
      page.evaluate(() =>
        (
          globalThis as typeof globalThis & {
            __tourBadgeCalls: string[];
          }
        ).__tourBadgeCalls.slice(),
      );
    const languagePreference = () =>
      page.evaluate(() => localStorage.getItem("izbhle-task-app.language"));
    if (language === "de") {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.emulateMedia({ colorScheme: "dark" });
    } else await page.emulateMedia({ colorScheme: "light" });
    await page.goto("./");
    const welcome = page.getByRole("dialog");
    await expect(welcome).toHaveAccessibleName(labels.de.welcome);
    if (language === "de")
      await page.evaluate(
        () => (document.documentElement.style.fontSize = "120%"),
      );
    else
      await welcome
        .getByRole("combobox", { name: "Sprache" })
        .selectOption("en");
    await expect(welcome).toHaveAccessibleName(t.welcome);
    const before = await row(page);
    expect(before.onboarding).toBe("pending");
    await button(page, t.start).click();
    const chapter = async (id: string, screen: string) => {
      await expect(page.locator("[data-tour-step]")).toHaveAttribute(
        "data-tour-step",
        id,
      );
      await expect(
        page.getByRole("heading", { name: screen, level: 1 }),
      ).toBeVisible();
      await expect(page.locator("header")).toContainText(t.practice);
      await expect(page.locator("[data-tour-transition]")).toHaveCount(0);
      await expect(page.locator("[data-tour-target]")).toHaveCount(0);
      // Long labels and guidance must stay inside the mobile viewport.
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    };
    const next = () => button(page, t.next).click();
    const cue = async (
      step: string,
      from: string,
      destination: string,
      label: string,
    ) => {
      // The requested chapter must NOT have changed yet. The cue stays on
      // the actual control until a deliberate click or keyboard activation.
      const coach = page.locator("[data-tour-step]");
      await expect(coach).toHaveAttribute("data-tour-step", step);
      await expect(coach).toHaveAttribute("data-tour-transition", destination);
      await expect(
        page.getByRole("heading", { name: from, level: 1 }),
      ).toBeVisible();
      const target = button(page, label);
      await expect(page.locator("[data-tour-target]")).toHaveCount(1);
      await expect(target).toHaveAttribute("data-tour-target", /./);
      await expect(target).not.toHaveAttribute("aria-current", "page");
      if (from !== t.settings)
        await expect(button(page, from)).toHaveAttribute(
          "aria-current",
          "page",
        );
      await expect(target).toBeVisible();
      await expect(target).toBeFocused();
      await expect(target).toHaveAccessibleDescription(
        new RegExp(language === "de" ? "markierte" : "highlighted"),
      );
      await expect(target).toHaveCSS("outline-width", "3px");
      await expect(target).toHaveCSS("outline-style", "solid");
      await expect(target).toHaveCSS(
        "outline-color",
        language === "de" ? "rgb(164, 200, 185)" : "rgb(6, 100, 80)",
      );
      await expect(target).toHaveCSS(
        "background-color",
        language === "de" ? "rgb(48, 61, 53)" : "rgb(232, 239, 234)",
      );
      await expect(coach.locator("#tour-step-heading")).toContainText(label);
      return target;
    };
    const followNext = async (
      step: string,
      from: string,
      destination: string,
      label: string,
    ) => {
      await next();
      await (await cue(step, from, destination, label)).click();
    };

    await (await cue("start", t.now, "pool", t.pool)).press("Enter");
    await chapter("pool", t.pool);
    const beforeBadges = await badgeCalls();
    const beforeLanguage = await languagePreference();
    await button(page, t.newTask).click();
    await page.getByLabel(t.title, { exact: true }).fill("Transient task");
    await button(page, t.plan).click();
    await expect(
      page.getByText("Transient task", { exact: true }),
    ).toBeVisible();

    await next();
    await cue("pool", t.pool, "contexts", t.settings);
    // Cancel returns to the current explanation without moving or trapping
    // the user; requesting the same transition again remains possible.
    await button(
      page,
      language === "de" ? "Zurück zu Schritt 1" : "Return to step 1",
    ).click();
    await chapter("pool", t.pool);
    await expect(page.locator("#tour-step-heading")).toBeFocused();
    await followNext("pool", t.pool, "contexts", t.settings);
    await chapter("contexts", t.settings);
    await button(page, t.newPlace).click();
    await page.getByLabel(t.name, { exact: true }).fill("Transient place");
    await button(page, t.save).click();
    await expect(
      page.getByText("Transient place", { exact: true }),
    ).toBeVisible();
    await button(page, t.back).click();
    await cue("contexts", t.settings, "pool", t.pool);
    // The Settings checkmark can reach the same route, but is not the
    // highlighted task-pool tab. It must not advance the tour.
    await button(page, t.backToBoard).click();
    await expect(
      page.getByRole("heading", { name: t.pool, level: 1 }),
    ).toBeVisible();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "contexts",
    );
    await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
      "data-tour-transition",
      "pool",
    );
    await expect(button(page, t.pool)).toHaveAttribute("aria-current", "page");
    await expect(button(page, t.pool)).toHaveAttribute(
      "data-tour-target",
      "Vorgeplant",
    );
    await button(page, t.pool).press("Enter");
    await chapter("pool", t.pool);
    await expect(
      page.getByText("Transient task", { exact: true }),
    ).toBeVisible();
    await followNext("pool", t.pool, "contexts", t.settings);
    await chapter("contexts", t.settings);

    await next();
    await cue("contexts", t.settings, "draw", t.now);
    // Creating a task directly in Now navigates there from the pool, but
    // does not activate the highlighted Now tab or advance the chapter.
    await button(page, t.pool).click();
    await button(page, t.newTask).click();
    await page
      .getByLabel(t.title, { exact: true })
      .fill("Direct practice task");
    await button(page, t.direct).click();
    await expect(
      page.getByRole("heading", { name: t.now, level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText("Direct practice task", { exact: true }),
    ).toBeVisible();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "contexts",
    );
    await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
      "data-tour-transition",
      "draw",
    );
    await expect(button(page, t.now)).toHaveAttribute(
      "data-tour-target",
      "Aktuell",
    );
    await button(page, t.now).click();
    await chapter("draw", t.now);
    await button(page, t.match).click();
    await expect(page.getByRole("dialog")).toHaveAccessibleName(t.where);
    await page.getByRole("combobox", { name: t.places }).click();
    await page.getByRole("option", { name: t.home }).click();
    await page.keyboard.press("Escape");
    await button(page, t.autoAdd).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText(t.picked, { exact: true })).toBeVisible();
    await expect(page.getByText("Transient task", { exact: true })).toHaveCount(
      0,
    );

    await next();
    await chapter("finish", t.now);
    await page.getByText(t.water, { exact: true }).click();
    await button(page, t.complete).click();
    await button(page, t.undo).click();
    await expect(page.getByText(t.water, { exact: true })).toBeVisible();
    await page.getByText(t.water, { exact: true }).click();
    await button(page, t.complete).click();

    await next();
    await cue("finish", t.now, "goals", t.goals);
    // Other navigation remains usable. A different tab is not falsely
    // counted as arrival at the announced chapter.
    await button(page, t.archive).click();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "finish",
    );
    await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
      "data-tour-transition",
      "goals",
    );
    await expect(
      page.getByRole("heading", { name: t.archive, level: 1 }),
    ).toBeVisible();
    await expect(button(page, t.goals)).toHaveCSS("outline-width", "3px");
    // Cancel should not present the old Now explanation over Archive or
    // silently teleport. It requests a guided return to the current step.
    const returnToStep =
      language === "de" ? "Zurück zu Schritt 4" : "Return to step 4";
    await button(page, returnToStep).click();
    await cue("finish", t.archive, "finish", t.now);
    await expect(button(page, returnToStep)).toHaveCount(0);
    await button(page, t.now).click();
    await chapter("finish", t.now);
    await followNext("finish", t.now, "goals", t.goals);
    await chapter("goals", t.goals);
    await button(page, t.newGoal).click();
    await page.getByLabel(t.title, { exact: true }).fill("Transient goal");
    await button(page, t.daily).click();
    await page.getByLabel(t.count, { exact: true }).selectOption("3");
    await button(page, t.save).click();

    await followNext("goals", t.goals, "currentGoal", t.now);
    await chapter("currentGoal", t.now);
    await page.getByText("Transient goal", { exact: true }).click();
    await button(page, t.currentTarget).click();
    await page.getByLabel(t.currentCount, { exact: true }).selectOption("2");
    await button(page, t.save).click();
    await button(page, t.unit).click();
    await button(page, t.skipPeriod).click();

    await followNext("currentGoal", t.now, "archive", t.archive);
    await chapter("archive", t.archive);
    await expect(page.getByText(t.archived, { exact: true })).toBeVisible();
    await expect(page.getByText(t.water, { exact: true })).toBeVisible();
    await page.getByText("Transient goal", { exact: true }).click();
    await expect(
      page.getByText(language === "de" ? "1 von 2 Einheiten" : "1 of 2 units"),
    ).toBeVisible();

    await followNext("archive", t.archive, "settings", t.settings);
    await chapter("settings", t.settings);
    const finalCoach = page.locator("[data-tour-step]");
    await expect(finalCoach.getByRole("button")).toHaveCount(2);
    await expect(button(page, t.exit)).toHaveCount(0);
    await expect(button(page, t.finish)).toBeVisible();
    await expect(button(page, t.back)).toBeVisible();
    // Back remains available without exposing a second tour-closing action.
    await button(page, t.back).click();
    await (await cue("settings", t.settings, "archive", t.archive)).click();
    await chapter("archive", t.archive);
    await expect(button(page, t.exit)).toBeVisible();
    await followNext("archive", t.archive, "settings", t.settings);
    await chapter("settings", t.settings);
    await expect(finalCoach.getByRole("button")).toHaveCount(2);
    await expect(button(page, t.exit)).toHaveCount(0);
    await expect(button(page, t.export)).toBeDisabled();
    await expect(page.locator('input[type="file"]')).toBeDisabled();
    const languageField = page.getByRole("combobox", {
      name: language === "de" ? "Sprache" : "Language",
    });
    const badgeField = page.getByRole("switch", {
      name:
        language === "de"
          ? "Kritische Aufgaben am App-Symbol anzeigen"
          : "Show critical tasks on the app icon",
    });
    await expect(languageField).toBeDisabled();
    await expect(badgeField).toBeDisabled();
    expect(await badgeCalls()).toEqual(beforeBadges);
    expect(await languagePreference()).toBe(beforeLanguage);
    // Work in practice never touches data in the actual persisted workspace.
    expect(await row(page)).toEqual(before);
    await button(page, t.finish).click();
    await expect(page.locator("[data-tour-step]")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: t.now, level: 1 }),
    ).toBeFocused();
    const after = await row(page);
    expect(after).toEqual({ ...before, onboarding: "completed" });
    await expect(page.getByText(t.picked, { exact: true })).toHaveCount(0);
    await button(page, t.pool).click();
    await expect(page.getByText("Transient task", { exact: true })).toHaveCount(
      0,
    );
    await button(page, t.settings).click();
    await expect(
      page.getByText("Transient place", { exact: true }),
    ).toHaveCount(0);
    await expect(button(page, t.export)).toBeEnabled();
    await expect(languageField).toBeEnabled();
    await expect(badgeField).toBeEnabled();
    expect(await badgeCalls()).toEqual(beforeBadges);
    expect(await languagePreference()).toBe(beforeLanguage);

    // Replay works offline and a discard from an open practice editor returns
    // to the real Settings/previous board, without downgrading completion.
    await expect(
      page.getByText(
        language === "de" ? "Offline verfügbar" : "Available offline",
      ),
    ).toBeVisible();
    await context.setOffline(true);
    await button(page, t.replay).click();
    await (await cue("start", t.settings, "pool", t.pool)).click();
    await chapter("pool", t.pool);
    await button(page, t.newTask).click();
    await page.getByLabel(t.title, { exact: true }).fill("Discard this draft");
    await button(page, t.exit).click();
    await expect(
      page.getByRole("heading", { name: t.settings, level: 1 }),
    ).toBeVisible();
    await expect(button(page, t.replay)).toBeFocused();
    await button(page, t.backToBoard).click();
    await expect(
      page.getByRole("heading", { name: t.pool, level: 1 }),
    ).toBeVisible();
    expect(await row(page)).toEqual(after);
    expect(await badgeCalls()).toEqual(beforeBadges);
    expect(await languagePreference()).toBe(beforeLanguage);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: t.now, level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

test("interrupted or skipped first tour is independent of the other environment; legacy workspaces stay quiet", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await expect(page.getByRole("dialog")).toHaveAccessibleName("Willkommen!");
  await button(page, "Einführung starten").click();
  await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
    "data-tour-transition",
    "pool",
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
  await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
    "data-tour-transition",
    "pool",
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
  test(`tour destination gently pulses in ${colorScheme}, stays marked, and respects reduced motion`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("./");
    await button(page, "Einführung starten").click();
    const target = button(page, "Aufgabenpool");
    await expect(target).toHaveAttribute("data-tour-target", "Vorgeplant");
    await expect(target).toBeFocused();
    await expect(target).toHaveCSS("animation-name", "none");
    await expect(target).toHaveCSS("outline-offset", "-3px");

    // Start the optional motion only after the actual cue is visible so the
    // test does not depend on wall-clock timing or the speed of page loading.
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
      // Inspect a real CSS animation at defined offsets, not arbitrary sleeps.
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

    // Completing the visual cycles cannot change the active board or chapter.
    await expect(
      page.getByRole("heading", { name: "Aktuell", level: 1 }),
    ).toBeVisible();
    await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
      "data-tour-transition",
      "pool",
    );
    await expect(target).toHaveCSS("outline-width", "3px");
    await expect(target).toHaveCSS("outline-offset", "-3px");
    await target.press("Enter");
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "pool",
    );
    await expect(target).not.toHaveAttribute("data-tour-target", /./);
    await expect(target).toHaveCSS("animation-name", "none");

    // Both kinds of actual destination get the cue, even on a narrow screen.
    await button(page, "Weiter").click();
    const gear = button(page, "Einstellungen");
    await expect(gear).toHaveAttribute("data-tour-target", "settings");
    await expect(gear).toBeFocused();
    await expect(gear).toHaveCSS("animation-name", "tour-destination-pulse");
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await expect(gear).toHaveCSS("animation-name", "none");
    await expect(gear).toHaveCSS("outline-offset", "-3px");
    await expect(gear).toHaveCSS("outline-width", "3px");
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "pool",
    );
    await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
      "data-tour-transition",
      "contexts",
    );
    await gear.click();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "contexts",
    );
    await button(page, "Übung beenden").click();
    await expect(page.locator("[data-tour-target]")).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Aktuell", level: 1 }),
    ).toBeFocused();
  });
}
