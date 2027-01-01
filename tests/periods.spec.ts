import { skipFirstTour } from "./first-tour";
import { test, expect, type Page, type Locator } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
async function create(
  page: Page,
  title: string,
  frequency: string,
  label: string,
  standard: string,
) {
  await button(page, "Vorsätze").click();
  await button(page, "Neuer Vorsatz").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await expect(button(page, "Wöchentlich")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await button(page, frequency).click();
  await expect(button(page, frequency)).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel(label + " als Standard").fill(standard);
  await button(page, "Speichern").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2027-01-30T12:00:00+01:00") });
  await page.goto("./");
  await skipFirstTour(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
});
test("daily, weekly and monthly goals advance independently while offline", async ({
  page,
  context,
}) => {
  await create(page, "Yoga", "Täglich", "Tagesziel", "Atmen");
  await create(page, "Lesen", "Wöchentlich", "Wochenziel", "Buch");
  await create(page, "Zeichnen", "Monatlich", "Monatsziel", "Porträt");
  await button(page, "Aktuell").click();
  await page.getByText("Yoga", { exact: true }).click();
  await button(page, "Tagesziel ändern").click();
  await page.getByLabel("Tagesziel", { exact: true }).fill("Dehnen");
  await button(page, "Speichern").click();
  await button(page, "Für heute erledigt").click();
  await page.getByText("Zeichnen", { exact: true }).click();
  await button(page, "Für diesen Monat aussetzen").click();
  await expect(page.getByRole("main").getByRole("heading")).toHaveCount(1);
  await context.setOffline(true);
  await page.clock.fastForward(12 * 3600 * 1000);
  await expect(page.getByText("Täglich · Atmen")).toBeVisible();
  await expect(page.getByText("Zeichnen", { exact: true })).toHaveCount(0);
  await button(page, "Archiv").click();
  await page.getByText("Yoga", { exact: true }).click();
  await expect(page.getByText("Dehnen", { exact: true })).toBeVisible();
  await expect(page.getByText("Ausgesetzt · Januar 2027")).toBeVisible();
  await page.clock.fastForward(24 * 3600 * 1000);
  await page.reload();
  await expect(page.getByRole("main").getByRole("heading")).toHaveCount(3);
  await expect(page.getByText("Monatlich · Porträt")).toBeVisible();
  await button(page, "Archiv").click();
  await expect(page.getByRole("main").getByRole("heading")).toHaveCount(4);
});
test("an open weekly goal can be switched to daily immediately", async ({
  page,
}) => {
  await create(page, "Yoga", "Wöchentlich", "Wochenziel", "Atmen");
  await page.getByText("Yoga", { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await button(page, "Täglich").click();
  await expect(page.getByText(/Gilt ab sofort.*31\. Jan/)).toBeVisible();
  await page.getByLabel("Tagesziel als Standard").fill("Dehnen");
  await button(page, "Speichern").click();
  await expect(page.getByText("Täglich · Offen")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Täglich · Dehnen")).toBeVisible();
  await button(page, "Archiv").click();
  await expect(page.getByText("Noch keine Einträge")).toBeVisible();
});
test("a completed goal changes frequency at its old reset and preserves the snapshot", async ({
  page,
}) => {
  await create(page, "Yoga", "Täglich", "Tagesziel", "Atmen");
  await button(page, "Aktuell").click();
  await page.getByText("Yoga", { exact: true }).click();
  await button(page, "Für heute erledigt").click();
  await expect(page.getByRole("heading", { name: "Alles frei" })).toBeVisible();
  await button(page, "Vorsätze").click();
  await page.getByText("Yoga", { exact: true }).click();
  await button(page, "Bearbeiten").click();
  await button(page, "Monatlich").click();
  await expect(page.getByText(/Monatlich ab 31\. Jan/)).toBeVisible();
  await page.getByLabel("Monatsziel als Standard").fill("Kurs");
  await button(page, "Speichern").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(/Monatlich ab 31\. Jan.*Kurs/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Alles frei" })).toBeVisible();
  await expect(page.getByText("Yoga", { exact: true })).toHaveCount(0);
  await page.clock.fastForward(12 * 3600 * 1000);
  await expect(page.getByText("Monatlich · Kurs")).toBeVisible();
  await button(page, "Archiv").click();
  await page.getByText("Yoga", { exact: true }).click();
  await expect(page.getByText("Atmen", { exact: true })).toBeVisible();
});

test("daily reminders can be dismissed independently of monthly reminders", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await create(page, "Yoga", "Täglich", "Tagesziel", "Atmen");
  await create(page, "Wandern", "Monatlich", "Monatsziel", "Ausflug");
  await button(page, "Einstellungen").click();
  for (const name of ["An Tagesziele erinnern", "An Monatsziele erinnern"]) {
    const toggle = page.getByRole("switch", { name });
    await toggle.click();
    await expect(toggle).toBeChecked();
  }
  await button(page, "Aktuell").click();
  const daily = page.getByRole("alert").filter({ hasText: "Neuer Tag" });
  const monthly = page.getByRole("alert").filter({ hasText: "Neuer Monat" });
  await expect(monthly).toBeVisible();
  await daily.getByRole("button").click();
  await expect(daily).toHaveCount(0);
  await monthly.getByRole("button").click();
  await expect(monthly).toHaveCount(0);
  await page.clock.fastForward(12 * 3600 * 1000);
  await expect(daily).toBeVisible();
  await expect(monthly).toHaveCount(0);
});

for (const scheme of ["light", "dark"] as const) {
  test(`T12/T19 both unit pickers match adjacent ${scheme} form inputs`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 320, height: 640 });
    const paper = scheme === "dark" ? "rgb(38, 42, 39)" : "rgb(255, 255, 255)";
    const fewer = button(page, "Eine Einheit weniger");
    const more = button(page, "Eine Einheit mehr");
    const css = (locator: Locator, property: string) =>
      locator.evaluate(
        (element, prop) => getComputedStyle(element).getPropertyValue(prop),
        property,
      );

    async function checkPalette(label: string, adjacentLabel: string) {
      const picker = page.getByRole("combobox", { name: label });
      const adjacent = page.getByRole("textbox", {
        name: adjacentLabel,
        exact: true,
      });
      const pickerRoot = picker.locator("..");
      const adjacentRoot = adjacent.locator("..");
      const pickerOutline = pickerRoot.locator("fieldset");
      const adjacentOutline = adjacentRoot.locator("fieldset");
      const arrow = pickerRoot.locator("svg");
      await expect(picker).toBeVisible();
      await expect(picker).toHaveJSProperty("tagName", "SELECT");
      await expect(picker).toHaveCSS("color-scheme", scheme);
      await expect(picker).toHaveCSS("height", "44px");
      await expect(more).toHaveCSS("width", "44px");
      await expect(fewer).toHaveCSS("width", "44px");
      // The form input itself is the reference, not the goal-card accent.
      await expect(picker).toHaveCSS("color", await css(adjacent, "color"));
      await expect(picker).toHaveCSS(
        "background-color",
        await css(adjacent, "background-color"),
      );
      await expect(pickerRoot).toHaveCSS(
        "background-color",
        await css(adjacentRoot, "background-color"),
      );
      await expect(more).toHaveCSS("color", await css(arrow, "color"));
      await expect(picker.locator("option").first()).toHaveCSS(
        "background-color",
        paper,
      );
      await expect(picker.locator("option").first()).toHaveCSS(
        "color",
        await css(adjacent, "color"),
      );
      await expect(more.locator("..")).toHaveJSProperty(
        "scrollWidth",
        await more.locator("..").evaluate((el) => el.clientWidth),
      );

      // Compare the standard outlined field in each interaction state.
      await more.focus();
      await page.mouse.move(0, 0);
      await expect(adjacentOutline).toHaveCSS("border-top-width", "1px");
      await expect(pickerOutline).toHaveCSS(
        "border-top-color",
        await css(adjacentOutline, "border-top-color"),
      );
      await adjacent.hover();
      const hoverColor = await css(adjacentOutline, "border-top-color");
      await picker.hover();
      await expect(pickerOutline).toHaveCSS("border-top-color", hoverColor);

      await adjacent.focus();
      await expect(adjacentOutline).toHaveCSS("border-top-width", "2px");
      const focusColor = await css(adjacentOutline, "border-top-color");
      await picker.focus();
      await expect(picker).toBeFocused();
      await expect(pickerOutline).toHaveCSS("border-top-width", "2px");
      await expect(pickerOutline).toHaveCSS("border-top-color", focusColor);
      return { picker, buttonColor: await css(arrow, "color") };
    }

    await button(page, "Vorsätze").click();
    await button(page, "Neuer Vorsatz").click();
    await page.getByLabel("Titel", { exact: true }).fill("Training");
    const { picker: standard, buttonColor } = await checkPalette(
      "Standardziel (Anzahl)",
      "Titel",
    );
    await expect(fewer).toBeDisabled();
    const disabledColor = await css(fewer, "color");
    expect(disabledColor).not.toBe(buttonColor);
    await more.click();
    await expect(standard).toHaveValue("2");
    await expect(fewer).toHaveCSS("color", buttonColor);
    await standard.selectOption("50");
    await expect(more).toBeDisabled();
    await expect(more).toHaveCSS("color", disabledColor);
    await standard.selectOption("3");
    await button(page, "Speichern").click();

    await button(page, "Aktuell").click();
    await page.getByText("Training", { exact: true }).click();
    await button(page, "Wochenziel ändern").click();
    const { picker: current, buttonColor: currentButtonColor } =
      await checkPalette("Ziel für diesen Zeitraum (Anzahl)", "Wochenziel");
    await expect(current).toHaveValue("3");
    await expect(fewer).toHaveCSS("color", currentButtonColor);
    await fewer.click();
    await expect(current).toHaveValue("2");
    await button(page, "Speichern").click();
    await expect(page.getByText("0 von 2 Einheiten")).toBeVisible();
    await page.reload();
    await expect(page.getByText("0 von 2 Einheiten")).toBeVisible();
  });
}

test("weekly units have a temporary target, undo, offline progress and a final action", async ({
  page,
  context,
}) => {
  await button(page, "Vorsätze").click();
  await button(page, "Neuer Vorsatz").click();
  await page.getByLabel("Titel", { exact: true }).fill("Training");
  const picker = page.getByRole("combobox", { name: "Standardziel (Anzahl)" });
  await expect(button(page, "Eine Einheit weniger")).toBeDisabled();
  await picker.selectOption("50");
  await expect(button(page, "Eine Einheit mehr")).toBeDisabled();
  await picker.selectOption("2");
  await button(page, "Eine Einheit mehr").click();
  await expect(picker).toHaveValue("3");
  await button(page, "Speichern").click();
  await button(page, "Aktuell").click();
  await page.getByText("Training", { exact: true }).click();
  await button(page, "Wochenziel ändern").click();
  await button(page, "Eine Einheit weniger").click();
  await button(page, "Speichern").click();
  await expect(page.getByText(/0 von 2 Einheiten/)).toBeVisible();
  await button(page, "Einheit abgeschlossen").click();
  await expect(page.getByText(/1 von 2 Einheiten/)).toBeVisible();
  await button(page, "Rückgängig").click();
  await expect(page.getByText(/0 von 2 Einheiten/)).toBeVisible();
  await button(page, "Einheit abgeschlossen").click();
  await expect(button(page, "Für diese Woche erledigt")).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByText("Training", { exact: true }).click();
  await button(page, "Für diese Woche erledigt").click();
  await expect(page.getByText("Training", { exact: true })).toHaveCount(0);
  await button(page, "Archiv").click();
  await page.getByText("Training", { exact: true }).click();
  await expect(
    page.getByText("2 von 2 Einheiten", { exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(36 * 3600 * 1000);
  await button(page, "Aktuell").click();
  await expect(page.getByText(/0 von 3 Einheiten/)).toBeVisible();
});

test("T16 consecutive units undo newest first, including the final unit", async ({
  page,
}) => {
  await button(page, "Einstellungen").click();
  const permanent = page.getByRole("switch", {
    name: "Rückgängig ohne Zeitlimit",
  });
  await permanent.click();
  await expect(permanent).toBeChecked();
  await button(page, "Vorsätze").click();
  await button(page, "Neuer Vorsatz").click();
  await page.getByLabel("Titel", { exact: true }).fill("Laufen");
  await page.getByLabel("Standardziel (Anzahl)").selectOption("3");
  await button(page, "Speichern").click();
  await button(page, "Aktuell").click();
  await page.getByText("Laufen", { exact: true }).click();
  for (const n of [1, 2]) {
    await button(page, "Einheit abgeschlossen").click();
    await expect(page.getByText(n + " von 3 Einheiten")).toBeVisible();
  }
  await button(page, "Für diese Woche erledigt").click();
  await expect(
    page.getByRole("status").filter({ hasText: "Erledigt" }),
  ).toBeVisible();
  for (const n of [2, 1, 0]) {
    await button(page, "Rückgängig").click();
    await expect(page.getByText(n + " von 3 Einheiten")).toBeVisible();
  }
  await expect(button(page, "Rückgängig")).toHaveCount(0);
  await button(page, "Archiv").click();
  await expect(page.getByText("Laufen", { exact: true })).toHaveCount(0);
});
