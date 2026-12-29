import { expect, test, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-30T12:15:00+01:00"));
  await page.goto("./");
});

test("resets both saved dates from inside their calendars", async ({
  page,
}) => {
  const title = "Abholung";
  const start = button(page, "Verfügbar ab");
  const deadline = button(page, "Frist");
  const time = page.getByLabel("Uhrzeit", { exact: true });
  const important = page.getByLabel("Wichtig · Vorrang ab 48 Stunden vorher");
  const startCalendar = page.getByRole("dialog", { name: "Verfügbar ab" });
  const dueCalendar = page.getByRole("dialog", { name: "Frist" });

  await button(page, "Vorgeplant").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await button(page, "Weitere Optionen").click();
  await start.click();
  await startCalendar.getByRole("button", { name: "Nächster Monat" }).click();
  await startCalendar
    .getByRole("button", { name: "Montag, 1. Februar 2027" })
    .click();
  await deadline.click();
  await dueCalendar.getByRole("button", { name: "Nächster Monat" }).click();
  await dueCalendar
    .getByRole("button", { name: "Freitag, 5. Februar 2027" })
    .click();
  await time.fill("16:30");
  await important.check();
  await button(page, "Einplanen").click();

  await page.getByText(title, { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await expect(start).toHaveAccessibleDescription("01.02.2027");
  await expect(deadline).toHaveAccessibleDescription("05.02.2027");
  await expect(time).toHaveValue("16:30");
  await expect(important).toBeChecked();
  await start.click();
  await expect(
    startCalendar.getByRole("button", { name: "Montag, 1. Februar 2027" }),
  ).toBeFocused();
  await startCalendar.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect(start).toBeFocused();
  await expect(start).toHaveAccessibleDescription("Kein Datum");
  await expect(deadline).toHaveAccessibleDescription("05.02.2027");
  await deadline.press("Enter");
  await dueCalendar
    .getByRole("button", { name: "Zurücksetzen" })
    .press("Enter");
  await expect(deadline).toBeFocused();
  await expect(deadline).toHaveAccessibleDescription("Kein Datum");
  await expect(time).toHaveCount(0);
  await expect(important).toHaveCount(0);
  await button(page, "Speichern").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.reload();
  await button(page, "Vorgeplant").click();
  await page.getByText(title, { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await expect(start).toHaveAccessibleDescription("Kein Datum");
  await expect(deadline).toHaveAccessibleDescription("Kein Datum");
  await deadline.click();
  await expect(
    dueCalendar.getByRole("button", { name: "Zurücksetzen" }),
  ).toBeDisabled();
  await dueCalendar.getByRole("button", { name: "Nächster Monat" }).click();
  await dueCalendar
    .getByRole("button", { name: "Sonntag, 7. Februar 2027" })
    .click();
  await expect(time).toHaveValue("");
  await expect(important).not.toBeChecked();
});

test("navigates and resets the English calendar with the keyboard at 320px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => (document.documentElement.style.fontSize = "120%"));
  await button(page, "Einstellungen").click();
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await button(page, "Planned").click();
  await button(page, "New task").click();
  await button(page, "More options").click();
  const start = button(page, "Available from");
  const calendar = page.getByRole("dialog", { name: "Available from" });

  await start.press("Enter");
  expect(
    await calendar.evaluate(
      (element) => element.scrollWidth === element.clientWidth,
    ),
  ).toBe(true);
  await expect(
    calendar.getByRole("button", { name: "Saturday, 30 January 2027" }),
  ).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect(
    calendar.getByRole("button", { name: "Sunday, 28 February 2027" }),
  ).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(
    calendar.getByRole("button", { name: "Saturday, 27 February 2027" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(start).toBeFocused();
  await expect(start).toHaveAccessibleDescription("27 Feb 2027");
  await start.press("Enter");
  await page.keyboard.press("Escape");
  await expect(start).toBeFocused();
  await expect(start).toHaveAccessibleDescription("27 Feb 2027");
  await start.press("Enter");
  await calendar.getByRole("button", { name: "Reset" }).press("Enter");
  await expect(start).toHaveAccessibleDescription("No date");

  await start.press("Enter");
  const year = calendar.getByRole("textbox", { name: "Year" });
  await year.fill("2028");
  await calendar
    .getByRole("button", { name: "Sunday, 30 January 2028" })
    .click();
  await expect(start).toHaveAccessibleDescription("30 Jan 2028");

  await start.press("Enter");
  await year.fill("9999");
  const month = calendar.getByRole("combobox", { name: "Month" });
  await expect(month.locator('option[value="11"]')).toBeDisabled();
  await month.selectOption("10");
  await expect(
    calendar.getByRole("grid", { name: "November 9999" }),
  ).toBeVisible();
  await expect(
    calendar.getByRole("button", { name: "Next month" }),
  ).toBeDisabled();
});
