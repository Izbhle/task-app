import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
async function plan(page: Page, title: string, direct = false) {
  await button(page, "Vorgeplant").click();
  await button(page, "Neue Aufgabe").click();
  const field = page.getByLabel("Titel", { exact: true });
  await expect(field).toBeFocused();
  await field.fill(title);
  await button(page, direct ? "Direkt übernehmen" : "Einplanen").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await expect(page.getByRole("heading", { name: "Aktuell" })).toBeVisible();
});
test("T01 T08 T10 T18 T20 offline cold start, draw, notes and undo", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  context.on("request", (req) => requests.push(req.url()));
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await plan(page, "Paket holen");
  await plan(page, "Karte schreiben");
  await context.setOffline(true);
  const cold = await context.newPage();
  await page.close();
  await cold.goto("./");
  await button(cold, "Nächste Aufgabe").click();
  await button(cold, "Aufgabe ziehen").dblclick();
  await expect(cold.getByText("Paket holen", { exact: true })).toBeVisible();
  await expect(cold.getByText("Karte schreiben")).toHaveCount(0);
  const task = cold.getByRole("button", { name: /Paket holen/ });
  await expect(task.locator("svg.lucide-square")).toBeVisible();
  await task.click();
  await button(cold, "Anmerkungen ändern").click();
  const notes = "<img src=x onerror=alert(1)> & Grüße";
  await cold.getByLabel("Anmerkungen", { exact: true }).fill(notes);
  await button(cold, "Speichern").click();
  await expect(cold.getByText(notes)).toBeVisible();
  await button(cold, "Abbrechen").click();
  await button(cold, "Rückgängig").click();
  await expect(cold.getByText("Paket holen", { exact: true })).toBeVisible();
  await cold.reload();
  await cold.getByText("Paket holen", { exact: true }).click();
  await expect(cold.getByText(notes)).toBeVisible();
  await button(cold, "Abschließen").click();
  const archive = button(cold, "Abgeschlossen");
  await expect(archive.locator("svg.lucide-square-check")).toBeVisible();
  await archive.click();
  await expect(task.locator("svg.lucide-square-check")).toBeVisible();
  expect(
    requests.every(
      (url) =>
        url.startsWith("http://127.0.0.1:4173/task-app/") &&
        !decodeURI(url).includes("Paket") &&
        !url.includes("onerror"),
    ),
  ).toBe(true);
});
test("T02 T15 place selection cancels and settings return to previous board", async ({
  page,
}) => {
  await button(page, "Vorgeplant").click();
  await button(page, "Einstellungen").click();
  await button(page, "+ Ort hinzufügen").click();
  await page.getByLabel("Name", { exact: true }).fill("Büro");
  await button(page, "Speichern").click();
  await button(page, "Zurück zum Board").click();
  await expect(
    page.getByRole("heading", { name: "Vorgeplant", exact: true }),
  ).toBeVisible();
  await button(page, "Aktuell").click();
  await button(page, "Nächste Aufgabe").click();
  await page.getByRole("combobox").click();
  await page.getByRole("option", { name: "Büro" }).click();
  await page.keyboard.press("Escape");
  await button(page, "Abbrechen").click();
  await button(page, "Nächste Aufgabe").click();
  await expect(page.getByRole("combobox")).toHaveText("Keine Orte ausgewählt");
  await button(page, "Aufgabe ziehen").click();
  await expect(page.getByText("Keine Aufgaben mehr vorgeplant")).toBeVisible();
});
test("T11 T12 weekly override snapshots without changing the template", async ({
  page,
}) => {
  await plan(page, "Aktive Aufgabe", true);
  await button(page, "Vorsätze").click();
  await button(page, "Neuer Vorsatz").click();
  await page.getByLabel("Titel", { exact: true }).fill("Lesen");
  await page.getByLabel("Wochenziel als Standard").fill("Drei Kapitel");
  await button(page, "Speichern").click();
  await button(page, "Aktuell").click();
  await expect(
    page.getByRole("main").getByRole("heading").first(),
  ).toContainText("Lesen");
  await page.getByText("Lesen", { exact: true }).click();
  await button(page, "Wochenziel ändern").click();
  await page.getByLabel("Wochenziel", { exact: true }).fill("Zwei Kapitel");
  await button(page, "Speichern").click();
  await button(page, "Für diese Woche erledigt").click();
  await button(page, "Abgeschlossen").click();
  await page.getByText("Lesen", { exact: true }).click();
  await expect(page.getByText("Zwei Kapitel", { exact: true })).toBeVisible();
  await button(page, "Vorsätze").click();
  await page.getByText("Lesen", { exact: true }).click();
  await expect(page.getByText("Standard · Drei Kapitel")).toBeVisible();
});
test("T19 compact dark layout, keyboard focus and axe smoke check", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => (document.documentElement.style.fontSize = "120%"));
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
  await button(page, "Nächste Aufgabe").press("Enter");
  await expect(page.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(button(page, "Nächste Aufgabe")).toBeFocused();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});
test("T04 T09 reorders and takes multiple tasks with no availability gate", async ({
  page,
}) => {
  await plan(page, "Erste");
  await plan(page, "Zweite");
  await page.getByText("Zweite", { exact: true }).click();
  await button(page, "Nach oben").click();
  await expect(
    page.getByRole("main").getByRole("heading").first(),
  ).toContainText("Zweite");
  await page.reload();
  await button(page, "Vorgeplant").click();
  await expect(
    page.getByRole("main").getByRole("heading").first(),
  ).toContainText("Zweite");
  await page.getByText("Zweite", { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await button(page, "Verfügbar ab").click();
  const calendar = page.getByRole("dialog", { name: "Verfügbar ab" });
  const year = calendar.getByRole("textbox", { name: "Jahr" });
  await year.fill("2099");
  await year.press("Enter");
  await calendar.getByRole("combobox", { name: "Monat" }).selectOption("11");
  await calendar.getByRole("button", { name: /, 1\. Dezember 2099$/ }).click();
  await button(page, "Speichern").click();
  await button(page, "Aufgabe übernehmen").click();
  await page.getByText("Erste", { exact: true }).click();
  await button(page, "Aufgabe übernehmen").click();
  await button(page, "Aktuell").click();
  await expect(page.getByRole("main").getByRole("heading")).toHaveCount(2);
});
test("T17 export, cancel restore, then atomically replace local data", async ({
  page,
}, testInfo) => {
  await plan(page, "Original");
  await button(page, "Einstellungen").click();
  const pending = page.waitForEvent("download");
  await button(page, "Daten exportieren").click();
  const file = await pending;
  const path = testInfo.outputPath("backup.json");
  await file.saveAs(path);
  await button(page, "Zurück zum Board").click();
  await plan(page, "Später");
  await button(page, "Einstellungen").click();
  const input = page.locator("input[type=file]");
  await input.setInputFiles(path);
  await expect(page.getByRole("dialog")).toContainText("1 Aufgaben");
  await button(page, "Abbrechen").click();
  await button(page, "Vorgeplant").click();
  await expect(page.getByText("Später", { exact: true })).toBeVisible();
  await button(page, "Einstellungen").click();
  await input.setInputFiles(path);
  await button(page, "Alles ersetzen").click();
  await button(page, "Vorgeplant").click();
  await expect(page.getByText("Original", { exact: true })).toBeVisible();
  await expect(page.getByText("Später", { exact: true })).toHaveCount(0);
});
test("stale editor cannot overwrite another window after a foreground refresh", async ({
  page,
  context,
}) => {
  await plan(page, "Ursprung");
  await page.getByText("Ursprung", { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await page.getByLabel("Titel", { exact: true }).fill("Alter Entwurf");
  const other = await context.newPage();
  await other.goto("./");
  await button(other, "Vorgeplant").click();
  await other.getByText("Ursprung", { exact: true }).click();
  await button(other, "Bearbeiten").click();
  await other.getByLabel("Titel", { exact: true }).fill("Aktuelle Fassung");
  await button(other, "Speichern").click();
  await expect(
    other.getByText("Aktuelle Fassung", { exact: true }),
  ).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(
    page.getByText("Aktuelle Fassung", { exact: true }),
  ).toBeAttached();
  await button(page, "Speichern").click();
  await expect(
    page.getByText(/Daten wurden inzwischen geändert/),
  ).toBeVisible();
  await page.reload();
  await button(page, "Vorgeplant").click();
  await expect(
    page.getByText("Aktuelle Fassung", { exact: true }),
  ).toBeVisible();
});
