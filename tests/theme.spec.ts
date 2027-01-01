import { skipFirstTour } from "./first-tour";
import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

// Independent expectations for the approved calmer palette, not imported from
// implementation; changes in semantic assignments must remain visible.
const expected = {
  light: {
    canvas: "rgb(245, 245, 242)",
    paper: "rgb(255, 255, 255)",
    text: "rgb(37, 43, 41)",
    muted: "rgb(96, 105, 99)",
    primary: "rgb(6, 100, 80)",
    secondary: "rgb(103, 87, 107)",
    goal: "rgb(241, 239, 242)",
    action: "rgb(232, 239, 234)",
    line: "rgb(222, 223, 218)",
    illustrationBack: "rgb(232, 231, 225)",
    illustrationFront: "rgb(225, 231, 226)",
    urgent: "rgb(172, 50, 26)",
    field: "rgb(127, 136, 130)",
  },
  dark: {
    canvas: "rgb(27, 30, 28)",
    paper: "rgb(38, 42, 39)",
    text: "rgb(240, 242, 239)",
    muted: "rgb(178, 185, 179)",
    primary: "rgb(164, 200, 185)",
    secondary: "rgb(197, 183, 203)",
    goal: "rgb(45, 41, 48)",
    action: "rgb(48, 61, 53)",
    line: "rgb(65, 70, 65)",
    illustrationBack: "rgb(48, 51, 47)",
    illustrationFront: "rgb(58, 64, 57)",
    urgent: "rgb(255, 180, 169)",
    field: "rgb(129, 138, 130)",
  },
};

test("T19 theme switches keep MUI and CSS color roles in sync", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.setFixedTime(new Date("2027-01-30T12:15:00+01:00"));
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("./");
  await skipFirstTour(page);

  async function checkShell(scheme: keyof typeof expected) {
    const colors = expected[scheme];
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      colors.canvas,
    );
    await expect(page.locator("body")).toHaveCSS("color", colors.text);
    await expect(page.locator("nav")).toHaveCSS(
      "background-color",
      colors.paper,
    );
    await expect(page.locator("nav")).toHaveCSS(
      "border-top-color",
      colors.line,
    );
    await expect(button(page, "Aufgabenpool")).toHaveCSS("color", colors.muted);
    await expect(button(page, "Aktuell")).toHaveCSS("color", colors.primary);
    await expect(button(page, "Passende Aufgabe finden")).toHaveCSS(
      "background-color",
      colors.primary,
    );
    await expect(page.locator(".slip").first()).toHaveCSS(
      "background-color",
      colors.illustrationBack,
    );
    await expect(page.locator(".slip.front")).toHaveCSS(
      "background-color",
      colors.illustrationFront,
    );
    await expect(page.locator(".slip.front")).toHaveCSS(
      "border-top-color",
      colors.canvas,
    );
  }

  await checkShell("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await checkShell("dark");

  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill("Ordinary task");
  await button(page, "Zum Aufgabenpool hinzufügen").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill("Urgent task");
  await button(page, "Weitere Optionen").click();
  const deadline = page.getByLabel("Frist", { exact: true });
  await deadline.fill("2027-01-30");
  // Commit native date editing before interacting with the next control.
  // The actual visible switch label is the pointer target, not its oversized
  // transparent MUI input; WebKit's check() can fail at this transition.
  await deadline.blur();
  await expect(deadline).toHaveValue("2027-01-30");
  const important = page.getByRole("switch", {
    name: "Wichtig · Vorrang ab 48 Stunden vorher",
  });
  await expect(important).not.toBeChecked();
  await page
    .getByText("Wichtig · Vorrang ab 48 Stunden vorher", { exact: true })
    .click();
  await expect(important).toBeChecked();
  await button(page, "Zum Aufgabenpool hinzufügen").click();
  const ordinary = page.locator(".tile").filter({ hasText: "Ordinary task" });
  const urgent = page.locator(".tile").filter({ hasText: "Urgent task" });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const colors = expected[scheme];
    await expect(ordinary).toHaveCSS("background-color", colors.paper);
    await expect(ordinary.locator("svg.lucide-square")).toHaveCSS(
      "color",
      colors.muted,
    );
    await expect(urgent).toHaveCSS("background-color", colors.paper);
    await expect(urgent.locator("svg.lucide-triangle-alert")).toHaveCSS(
      "color",
      colors.urgent,
    );
    await expect(urgent.getByText(/Letzter Tag/)).toHaveCSS(
      "color",
      colors.urgent,
    );
    await expect(button(page, "Einstellungen")).toHaveCSS(
      "color",
      colors.muted,
    );
  }
  await ordinary.getByText("Ordinary task", { exact: true }).click();
  await expect(button(page, "Nach „Aktuell“ verschieben")).toHaveCSS(
    "background-color",
    expected.dark.action,
  );
  await button(page, "Nach „Aktuell“ verschieben").click();
  await button(page, "Vorsätze").click();
  await button(page, "Neuer Vorsatz").click();
  await page.getByLabel("Titel", { exact: true }).fill("Training");
  await page.getByLabel("Standardziel (Anzahl)").selectOption("2");
  await button(page, "Speichern").click();
  await button(page, "Aktuell").click();
  const goal = page.locator(".tile").filter({ hasText: "Training" });
  const progress = page.getByText("0 von 2 Einheiten", { exact: true });
  for (const scheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const colors = expected[scheme];
    await expect(goal).toHaveCSS("background-color", colors.goal);
    await expect(progress).toHaveCSS("color", colors.secondary);
    await expect(page.locator("nav")).toHaveCSS(
      "border-top-color",
      colors.line,
    );
  }
  // A goal editor is a form even though its board tile is violet. Verify
  // switching modes while the same editor remains open preserves ordinary
  // input semantics instead of leaking the goal tint into the counter.
  await page.getByText("Training", { exact: true }).click();
  await button(page, "Wochenziel ändern").click();
  const picker = page.getByRole("combobox", {
    name: "Ziel für diesen Zeitraum (Anzahl)",
  });
  const adjacent = page.getByRole("textbox", {
    name: "Wochenziel",
    exact: true,
  });
  await expect(picker).toHaveValue("2");
  await button(page, "Eine Einheit mehr").click();
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const colors = expected[scheme];
    await expect(adjacent).toHaveCSS("color", colors.text);
    await expect(picker).toHaveCSS("color", colors.text);
    await adjacent.focus();
    await expect(adjacent.locator("..").locator("fieldset")).toHaveCSS(
      "border-top-color",
      colors.primary,
    );
    await picker.focus();
    await expect(picker.locator("..").locator("fieldset")).toHaveCSS(
      "border-top-color",
      colors.primary,
    );
    await expect(picker).toHaveCSS(
      "background-color",
      await adjacent.evaluate((el) => getComputedStyle(el).backgroundColor),
    );
    await expect(picker.locator("option").first()).toHaveCSS(
      "background-color",
      colors.paper,
    );
    await expect(picker).toHaveValue("3");
    await expect(adjacent.locator("..").locator("fieldset")).toHaveCSS(
      "border-top-color",
      colors.field,
    );
  }
  await button(page, "Abbrechen").click();
  await expect(progress).toBeVisible();
  await button(page, "Einstellungen").click();
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const colors = expected[scheme];
    await expect(page.locator(".group").first()).toHaveCSS(
      "background-color",
      colors.paper,
    );
    await expect(page.getByRole("combobox", { name: "Sprache" })).toHaveCSS(
      "color",
      colors.text,
    );
  }
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
});
