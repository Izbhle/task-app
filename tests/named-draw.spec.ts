import { expect, test, type Page } from "@playwright/test";
import { skipFirstTour } from "./first-tour";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const named = (page: Page, title: string) =>
  button(page, `„${title}“ übernehmen`);
const workspaceRow = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<unknown>((resolve, reject) => {
        const open = indexedDB.open("izbhle-task-app");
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
  );
async function task(page: Page, title: string, place?: string, timed = false) {
  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  if (place || timed) {
    await button(page, "Weitere Optionen").click();
    if (place) {
      await page.getByRole("combobox", { name: "Orte" }).click();
      await page.getByRole("option", { name: place }).click();
      await page.keyboard.press("Escape");
    }
    if (timed) {
      const due = page.getByLabel("Frist", { exact: true });
      await due.fill("2027-01-30");
      await due.blur();
      const time = page.getByLabel("Uhrzeit", { exact: true });
      await time.fill("12:01");
      await time.blur();
      await page
        .getByText("Wichtig · Vorrang ab 48 Stunden vorher", { exact: true })
        .click();
      await expect(
        page.getByRole("switch", {
          name: "Wichtig · Vorrang ab 48 Stunden vorher",
        }),
      ).toBeChecked();
    }
  }
  await button(page, "Zum Aufgabenpool hinzufügen").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function match(page: Page) {
  await button(page, "Aktuell").click();
  await button(page, "Passende Aufgabe finden").click();
}

test("single named preview follows places, no-match recovery and full narrow accessible title", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.setFixedTime(new Date("2027-01-30T12:00:00+01:00"));
  await page.goto("./");
  await skipFirstTour(page);
  await button(page, "Einstellungen").click();
  await button(page, "+ Ort hinzufügen").click();
  await page.getByLabel("Name", { exact: true }).fill("Büro");
  await button(page, "Speichern").click();
  await button(page, "Zurück zum Board").click();
  const title = "SehrLangerAufgabennameOhneLeerzeichen".repeat(4);
  await task(page, title, "Büro", true);
  await match(page);
  const dialog = page.getByRole("dialog");
  const unavailable = button(page, "Keine passende Aufgabe");
  await expect(unavailable).toBeDisabled();
  await expect(dialog.getByText(new RegExp(title + ".*Büro"))).toBeVisible();
  const before = await workspaceRow(page);
  const box = (await unavailable.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await unavailable.evaluate((element: HTMLButtonElement) => {
    element.focus();
    element.click();
  });
  await expect(unavailable).not.toBeFocused();
  await expect(dialog).toBeVisible();
  expect(await workspaceRow(page)).toEqual(before);
  await dialog.getByRole("combobox", { name: "Orte" }).click();
  await page.getByRole("option", { name: "Büro" }).click();
  await page.keyboard.press("Escape");
  const choice = named(page, title);
  await expect(choice).toBeVisible();
  await expect(choice).toHaveAccessibleName(`„${title}“ übernehmen`);
  expect(
    await choice.evaluate(
      (element) => element.scrollWidth <= element.clientWidth + 1,
    ),
  ).toBe(true);
  await expect(unavailable).toHaveCount(0);
  await choice.focus();
  await expect(choice).toBeFocused();
  await choice.press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await button(page, "Passende Aufgabe finden").click();
  const empty = button(page, "Aufgabenpool leer");
  await expect(empty).toBeDisabled();
  // Draft place changes do not persist when the pool is empty.
  const after = await workspaceRow(page);
  await dialog.getByRole("combobox", { name: "Orte" }).click();
  await page.getByRole("option", { name: "Büro" }).click();
  await page.keyboard.press("Escape");
  await expect(empty).toBeDisabled();
  await empty.evaluate((element: HTMLButtonElement) => element.click());
  expect(await workspaceRow(page)).toEqual(after);
  await button(page, "Abbrechen").click();
  await expect(dialog).toHaveCount(0);
  await button(page, "Passende Aufgabe finden").click();
  await expect(dialog.getByRole("combobox", { name: "Orte" })).toContainText(
    "Büro",
  );
});

test("expired displayed task requires a fresh explicit tap rather than silently accepting the next", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-30T12:00:00+01:00"));
  await page.goto("./");
  await skipFirstTour(page);
  await task(page, "Expires first", undefined, true);
  await task(page, "Second task");
  await match(page);
  await expect(named(page, "Expires first")).toBeVisible();
  // Date changes without firing the workspace's planned clock refresh: the
  // transaction must compare the exact displayed choice at actual new time.
  await page.clock.setFixedTime(new Date("2027-01-30T12:01:00+01:00"));
  await named(page, "Expires first").click();
  await expect(
    page.getByText(
      "Die passende Aufgabe hat sich geändert. Prüfe die neue Auswahl.",
    ),
  ).toBeVisible();
  await expect(named(page, "Second task")).toBeVisible();
  await expect(
    page.locator("main").getByText("Second task", { exact: true }),
  ).toHaveCount(0);
  await named(page, "Second task").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Second task", { exact: true })).toBeVisible();
});

for (const activation of ["pointer", "keyboard"] as const) {
  test(`preview refresh during held ${activation} cannot accept the replacement`, async ({
    page,
  }) => {
    await page.clock.setFixedTime(new Date("2027-01-30T12:00:00+01:00"));
    await page.goto("./");
    await skipFirstTour(page);
    await task(page, "First choice", undefined, true);
    await task(page, "Other choice");
    await match(page);
    const first = named(page, "First choice");
    await expect(first).toBeVisible();
    if (activation === "pointer") {
      const bounds = (await first.boundingBox())!;
      await page.mouse.move(
        bounds.x + bounds.width / 2,
        bounds.y + bounds.height / 2,
      );
      await page.mouse.down();
    } else {
      await first.focus();
      await page.keyboard.down("Space");
    }
    await page.clock.setFixedTime(new Date("2027-01-30T12:01:00+01:00"));
    // Actual workspace refresh, not a bypass of the live preview.
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    const replacement = named(page, "Other choice");
    await expect(replacement).toBeVisible();
    await expect(
      page.getByText(
        "Die passende Aufgabe hat sich geändert. Prüfe die neue Auswahl.",
      ),
    ).toBeVisible();
    if (activation === "pointer") await page.mouse.up();
    else await page.keyboard.up("Space");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(
      page.locator("main").getByText("Other choice", { exact: true }),
    ).toHaveCount(0);
    await replacement.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Other choice", { exact: true })).toBeVisible();
  });
}

test("English no-match is disabled and becomes a named choice when time eligibility changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.setFixedTime(new Date("2027-01-30T12:00:00+01:00"));
  await page.goto("./");
  await skipFirstTour(page);
  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill("Tomorrow fixture");
  await button(page, "Weitere Optionen").click();
  const start = page.getByLabel("Verfügbar ab", { exact: true });
  await start.fill("2027-01-31");
  await start.blur();
  await expect(start).toHaveValue("2027-01-31");
  await button(page, "Zum Aufgabenpool hinzufügen").click();
  await button(page, "Einstellungen").click();
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await button(page, "Back to board").click();
  await button(page, "Now").click();
  await button(page, "Find a matching task").click();
  const unavailable = button(page, "No matching task");
  await expect(unavailable).toBeDisabled();
  await button(page, "Cancel").focus();
  await page.keyboard.press("Tab");
  await expect(unavailable).not.toBeFocused();
  const before = await workspaceRow(page);
  await unavailable.evaluate((element: HTMLButtonElement) => element.click());
  expect(await workspaceRow(page)).toEqual(before);
  await page.clock.setFixedTime(new Date("2027-01-31T12:00:00+01:00"));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  const choice = button(page, "Add “Tomorrow fixture”");
  await expect(choice).toBeEnabled();
  await choice.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText("Tomorrow fixture", { exact: true }),
  ).toBeVisible();
});
