import { skipFirstTour } from "./first-tour";
import { expect, test, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

test("switches the UI language and keeps existing planner content", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-30T12:15:00+01:00"));
  await page.goto("./");
  await skipFirstTour(page);
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page).toHaveTitle("Aufgaben und Vorsätze");
  await expect(page.locator("header")).toContainText("Samstag, 30. Januar");

  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill("Rechnung prüfen");
  await page
    .getByLabel("Anmerkungen", { exact: true })
    .fill("Betrag bestätigen");
  await button(page, "Zum Aufgabenpool hinzufügen").click();

  await button(page, "Einstellungen").click();
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle("Tasks and Goals");

  await button(page, "+ Add time window").click();
  await expect(
    page.getByRole("dialog", { name: "Add time window" }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Days of the week" }),
  ).toBeVisible();
  await expect(button(page, "Mon")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Cancel").click();

  await button(page, "Back to board").click();
  await expect(page.getByRole("heading", { name: "Task pool" })).toBeVisible();
  await expect(page.locator("header")).toContainText(/Saturday.*30 January/);
  await page.getByText("Rechnung prüfen", { exact: true }).click();
  await expect(
    page.getByText("Betrag bestätigen", { exact: true }),
  ).toBeVisible();
  await button(page, "Move to Now").click();

  await button(page, "Now").click();
  await button(page, "Find a matching task").click();
  await expect(
    page.getByRole("dialog", { name: "Where are you?" }),
  ).toBeVisible();
  await button(page, "Auto-add matching task").click();
  await expect(page.getByText("No tasks left in the pool")).toBeVisible();

  await page.getByText("Rechnung prüfen", { exact: true }).click();
  await button(page, "Complete").click();
  await button(page, "Archive").click();
  await expect(page.getByText("Today", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Completed · 12:15", { exact: true }),
  ).toBeVisible();

  await button(page, "Goals").click();
  await button(page, "New goal").click();
  await button(page, "Save").click();
  await expect(page.getByText("Enter a title.")).toBeVisible();
  await page.getByLabel("Title", { exact: true }).fill("Skizzieren");
  await button(page, "Monthly").click();
  await page.getByLabel("Default monthly target").fill("Drei Motive");
  await button(page, "Save").click();
  await expect(page.getByText("Monthly · Open")).toBeVisible();
  await button(page, "Now").click();
  await page.getByText("Skizzieren", { exact: true }).click();
  await button(page, "Done for this month").click();
  await button(page, "Archive").click();
  await expect(page.getByText("Done · January 2027")).toBeVisible();
});

test("persists language across offline cold starts and can switch back offline", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await skipFirstTour(page);
  await button(page, "Einstellungen").click();
  await expect(page.getByText("Offline verfügbar")).toBeVisible();
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await expect(page.getByText("Available offline")).toBeVisible();

  await context.setOffline(true);
  await page.close();
  const cold = await context.newPage();
  await cold.goto("./");
  await expect(cold.getByRole("heading", { name: "Now" })).toBeVisible();
  await expect(cold.locator("html")).toHaveAttribute("lang", "en");
  await expect(cold).toHaveTitle("Tasks and Goals");

  await button(cold, "Settings").click();
  await expect(
    cold.getByText(
      `App version ${process.env.VITE_APP_VERSION || "Development build"}`,
    ),
  ).toBeVisible();
  await cold.getByRole("combobox", { name: "Language" }).selectOption("de");
  await expect(
    cold.getByRole("heading", { name: "Einstellungen" }),
  ).toBeVisible();
  await expect(
    cold.getByText(
      `App-Version ${process.env.VITE_APP_VERSION || "Entwicklungsbuild"}`,
    ),
  ).toBeVisible();
  await cold.reload();
  await expect(cold.getByRole("heading", { name: "Aktuell" })).toBeVisible();
  await expect(cold).toHaveTitle("Aufgaben und Vorsätze");
});

test("English priority selection survives reload and switching back to German", async ({
  page,
}) => {
  await page.goto("./");
  await skipFirstTour(page);
  await button(page, "Einstellungen").click();
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await button(page, "Task pool").click();
  await button(page, "New task").click();
  await page.getByLabel("Title", { exact: true }).fill("Reading");
  await button(page, "More options").click();
  const priority = page.getByRole("combobox", { name: "Priority" });
  await priority.click();
  await page.getByRole("option", { name: "High" }).click();
  await expect(priority).toHaveText("High");
  await button(page, "Add to task pool").click();
  await expect(page.getByText("Reading", { exact: true })).toBeVisible();
  await page.reload();
  await button(page, "Task pool").click();
  await page.getByText("Reading", { exact: true }).click();
  await button(page, "Edit").click();
  await expect(priority).toHaveText("High");
  await button(page, "Cancel").click();
  await button(page, "Settings").click();
  await page.getByRole("combobox", { name: "Language" }).selectOption("de");
  await button(page, "Aufgabenpool").click();
  await page.getByText("Reading", { exact: true }).click();
  await expect(
    page.getByRole("region").getByText("Hoch", { exact: true }),
  ).toBeVisible();
});
