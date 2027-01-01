import { skipFirstTour } from "./first-tour";
import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

// These are the already established visible colors, not imported from the
// implementation: a role change must not silently change the approved UI.
const expected = {
  light: {
    canvas: "rgb(243, 246, 243)",
    paper: "rgb(255, 255, 255)",
    text: "rgb(20, 55, 46)",
    muted: "rgb(80, 112, 102)",
    primary: "rgb(6, 100, 80)",
    secondary: "rgb(113, 64, 176)",
    goal: "rgb(240, 234, 251)",
    action: "rgb(224, 242, 233)",
    line: "rgb(218, 229, 223)",
  },
  dark: {
    canvas: "rgb(16, 32, 29)",
    paper: "rgb(26, 48, 43)",
    text: "rgb(239, 250, 245)",
    muted: "rgb(190, 213, 204)",
    primary: "rgb(131, 227, 197)",
    secondary: "rgb(205, 177, 255)",
    goal: "rgb(53, 43, 72)",
    action: "rgb(27, 64, 55)",
    line: "rgb(53, 80, 71)",
  },
};

test("T19 theme switches keep MUI and CSS color roles in sync", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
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
      colors.goal,
    );
    await expect(page.locator(".slip.front")).toHaveCSS(
      "background-color",
      colors.action,
    );
    await expect(page.locator(".slip.front")).toHaveCSS(
      "border-top-color",
      colors.canvas,
    );
  }

  await checkShell("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await checkShell("dark");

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
    await expect(picker).toHaveCSS(
      "background-color",
      await adjacent.evaluate((el) => getComputedStyle(el).backgroundColor),
    );
    await expect(picker.locator("option").first()).toHaveCSS(
      "background-color",
      colors.paper,
    );
    await expect(picker).toHaveValue("3");
  }
  await button(page, "Abbrechen").click();
  await expect(progress).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);
});
