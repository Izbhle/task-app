import { expect, test, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-30T12:15:00+01:00"));
  await page.goto("./");
});

test("clears saved start and deadline dates using the editor buttons", async ({
  page,
}) => {
  const title = "Abholung";
  const start = page.getByLabel("Verfügbar ab", { exact: true });
  const deadline = page.getByLabel("Frist", { exact: true });
  const time = page.getByLabel("Uhrzeit", { exact: true });
  const important = page.getByLabel("Wichtig · Vorrang ab 48 Stunden vorher");
  const clearStart = button(page, "Startdatum löschen");
  const clearDeadline = button(page, "Frist löschen");

  await button(page, "Vorgeplant").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await button(page, "Weitere Optionen").click();
  await start.fill("2027-02-01");
  await deadline.fill("2027-02-05");
  await time.fill("16:30");
  await important.check();
  await button(page, "Einplanen").click();

  await page.getByText(title, { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await expect(start).toHaveValue("2027-02-01");
  await expect(deadline).toHaveValue("2027-02-05");
  await expect(time).toHaveValue("16:30");
  await expect(important).toBeChecked();
  for (const field of [start, deadline, time]) {
    await expect(field).toHaveJSProperty("defaultValue", "");
  }
  await button(page, "Uhrzeit löschen").click();
  await expect(time).toHaveValue("");
  await expect(deadline).toHaveValue("2027-02-05");
  await expect(important).toBeChecked();
  await button(page, "Speichern").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await button(page, "Vorgeplant").click();
  await page.getByText(title, { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await expect(time).toHaveValue("");
  await expect(deadline).toHaveValue("2027-02-05");
  await expect(important).toBeChecked();
  await time.fill("16:30");
  await clearStart.click();
  await expect(start).toHaveValue("");
  await expect(deadline).toHaveValue("2027-02-05");
  await clearDeadline.press("Enter");
  await expect(clearDeadline).toBeFocused();
  await expect(deadline).toHaveValue("");
  await expect(time).toHaveCount(0);
  await expect(important).toHaveCount(0);
  await button(page, "Speichern").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.reload();
  await button(page, "Vorgeplant").click();
  await page.getByText(title, { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await expect(start).toHaveValue("");
  await expect(deadline).toHaveValue("");
  await expect(clearStart).toBeDisabled();
  await expect(clearDeadline).toBeDisabled();
  await deadline.fill("2027-02-07");
  await expect(time).toHaveValue("");
  await expect(important).not.toBeChecked();
});

test("handles cleared native date inputs in the English editor", async ({
  page,
}) => {
  await button(page, "Einstellungen").click();
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await button(page, "Planned").click();
  await button(page, "New task").click();
  await button(page, "More options").click();
  const start = page.getByLabel("Available from", { exact: true });
  const deadline = page.getByLabel("Deadline", { exact: true });
  const time = page.getByLabel("Time", { exact: true });
  const clearStart = button(page, "Clear start date");
  const clearDeadline = button(page, "Clear deadline");
  await start.fill("2027-02-01");
  await deadline.fill("2027-02-05");
  await time.fill("16:30");

  await expect(clearStart).toBeEnabled();
  await expect(clearDeadline).toBeEnabled();
  // Simulate a picker dismissing with an empty DOM value and no change event.
  await time.focus();
  await time.evaluate((input: HTMLInputElement) => {
    input.value = "";
  });
  await time.blur();
  await expect(button(page, "Clear time")).toBeDisabled();
  await expect(deadline).toHaveValue("2027-02-05");
  await time.fill("16:30");
  await deadline.fill("");
  await expect(clearDeadline).toBeDisabled();
  await expect(time).toHaveCount(0);
  await expect(start).toHaveValue("2027-02-01");
  await start.fill("");
  await expect(clearStart).toBeDisabled();
});
