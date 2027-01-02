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
    secondary: "rgb(152, 87, 47)",
    secondaryHover: "rgb(127, 72, 39)",
    goal: "rgb(245, 238, 232)",
    action: "rgb(232, 239, 234)",
    line: "rgb(222, 223, 218)",
    illustrationBack: "rgb(232, 231, 225)",
    illustrationFront: "rgb(225, 231, 226)",
    urgent: "rgb(172, 50, 26)",
    field: "rgb(127, 136, 130)",
    testAccent: "rgb(150, 86, 0)",
    onAccent: "rgb(255, 255, 255)",
  },
  dark: {
    canvas: "rgb(27, 30, 28)",
    paper: "rgb(38, 42, 39)",
    text: "rgb(240, 242, 239)",
    muted: "rgb(178, 185, 179)",
    primary: "rgb(164, 200, 185)",
    secondary: "rgb(220, 162, 123)",
    secondaryHover: "rgb(195, 142, 107)",
    goal: "rgb(53, 46, 40)",
    action: "rgb(48, 61, 53)",
    line: "rgb(65, 70, 65)",
    illustrationBack: "rgb(48, 51, 47)",
    illustrationFront: "rgb(58, 64, 57)",
    urgent: "rgb(255, 180, 169)",
    field: "rgb(129, 138, 130)",
    testAccent: "rgb(255, 189, 97)",
    onAccent: "rgb(27, 30, 28)",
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
  await expect(deadline).not.toBeFocused();
  await expect(important).not.toBeChecked();
  const importantLabel = page.getByText(
    "Wichtig · Vorrang ab 48 Stunden vorher",
    { exact: true },
  );
  await importantLabel.scrollIntoViewIfNeeded();
  await expect(importantLabel).toBeInViewport();
  // A real associated-label pointer activation must still work. Record only
  // synthetic fixture event types/checked state on failure to distinguish
  // browser hit/label forwarding from controlled-state rollback.
  await important.evaluate((element: HTMLInputElement) => {
    const trace: {
      type: string;
      tag: string;
      checked: boolean;
      prevented: boolean;
    }[] = [];
    Object.defineProperty(element, "__activationTrace", { value: trace });
    const label = element.closest("label");
    if (!label) throw new Error("Missing associated switch label");
    for (const type of [
      "pointerdown",
      "mousedown",
      "pointerup",
      "mouseup",
      "click",
      "input",
      "change",
    ]) {
      label.addEventListener(
        type,
        (event) => {
          if (trace.length < 24)
            trace.push({
              type,
              tag: (event.target as Element).tagName,
              checked: element.checked,
              prevented: event.defaultPrevented,
            });
        },
        true,
      );
    }
  });
  await importantLabel.click();
  try {
    await expect(important).toBeChecked();
  } catch (error) {
    const trace = await important.evaluate(
      (element) =>
        (element as HTMLInputElement & { __activationTrace: unknown })
          .__activationTrace,
    );
    throw new Error(
      "Visible switch activation failed; synthetic event trace: " +
        JSON.stringify(trace),
      { cause: error },
    );
  }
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
    await expect(goal.locator("svg.lucide-repeat-2")).toHaveCSS(
      "color",
      colors.secondary,
    );
    await expect(ordinary).toHaveCSS("background-color", colors.paper);
    await expect(ordinary.locator("svg.lucide-square")).toHaveCSS(
      "color",
      colors.muted,
    );
    await expect(page.locator("nav")).toHaveCSS(
      "border-top-color",
      colors.line,
    );
  }
  // A goal editor is a form even though its board tile uses a warm goal tint. Verify
  // switching modes while the same editor remains open preserves ordinary
  // input semantics instead of leaking the goal tint into the counter.
  await page.getByText("Training", { exact: true }).click();
  const goalAction = button(page, "Einheit abgeschlossen");
  const editAction = button(page, "Wochenziel ändern");
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const colors = expected[scheme];
    await page.mouse.move(0, 0);
    await expect(goalAction).toHaveCSS("background-color", colors.secondary);
    await expect(goalAction).toHaveCSS("color", colors.onAccent);
    await expect(editAction).toHaveCSS("color", colors.secondary);
    await goalAction.hover();
    const hovered = await goalAction.evaluate((el) => {
      const css = getComputedStyle(el);
      const lum = (value: string) => {
        const rgb = value
          .match(/[\d.]+/g)!
          .slice(0, 3)
          .map((part) => Number(part) / 255)
          .map((part) =>
            part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4,
          );
        return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
      };
      const values = [lum(css.color), lum(css.backgroundColor)].sort(
        (a, b) => b - a,
      );
      return {
        contrast: (values[0] + 0.05) / (values[1] + 0.05),
        background: css.backgroundColor,
      };
    });
    expect(hovered.contrast).toBeGreaterThanOrEqual(4.5);
    expect(hovered.background).toBe(colors.secondaryHover);
    await page.mouse.move(0, 0);
    await editAction.focus();
    await page.keyboard.press("Tab");
    await expect(goalAction).toBeFocused();
    await expect(goalAction).toHaveCSS("outline-style", "solid");
  }
  await editAction.click();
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
    const save = button(page, "Speichern");
    await page.mouse.move(0, 0);
    await expect(save).toHaveCSS("background-color", colors.secondary);
    await expect(save).toHaveCSS("color", colors.onAccent);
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

test("explicit TEST identity stays distinct from the copper goal role", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./test/");
  await skipFirstTour(page);
  await button(page, "Vorsätze").click();
  await button(page, "Neuer Vorsatz").click();
  await page.getByLabel("Titel", { exact: true }).fill("Synthetic goal");
  await button(page, "Speichern").click();
  const goal = page.locator(".tile").filter({ hasText: "Synthetic goal" });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    const colors = expected[scheme];
    const marker = page.locator("header").getByText("TEST", { exact: true });
    await expect(marker).toBeVisible();
    await expect(marker).toHaveCSS("color", colors.testAccent);
    await expect(goal.locator("svg.lucide-repeat-2")).toHaveCSS(
      "color",
      colors.secondary,
    );
    await expect(goal).toHaveCSS("background-color", colors.goal);
    expect(colors.testAccent).not.toBe(colors.secondary);
  }
});
