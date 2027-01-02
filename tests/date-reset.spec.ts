import { skipFirstTour } from "./first-tour";
import { expect, test, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-01-30T12:15:00+01:00"));
  await page.goto("./");
  await skipFirstTour(page);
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

  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await button(page, "Weitere Optionen").click();
  await start.fill("2027-02-01");
  await deadline.fill("2027-02-05");
  await time.fill("16:30");
  await important.check();
  await button(page, "Zum Aufgabenpool hinzufügen").click();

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
  await button(page, "Aufgabenpool").click();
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
  await button(page, "Aufgabenpool").click();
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
  await button(page, "Task pool").click();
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
  await expect(start).toBeFocused();
  await expect(clearStart).toBeDisabled();
});

test.describe("iPhone task fields", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15",
  });

  test("ends editing on an empty native picker input", async ({ page }) => {
    await button(page, "Aufgabenpool").click();
    await button(page, "Neue Aufgabe").click();
    await button(page, "Weitere Optionen").click();
    const start = page.getByLabel("Verfügbar ab", { exact: true });
    const deadline = page.getByLabel("Frist", { exact: true });
    const time = page.getByLabel("Uhrzeit", { exact: true });

    for (const [field, value] of [
      [start, "2027-02-01"],
      [deadline, "2027-02-05"],
      [time, "16:30"],
    ] as const) {
      await field.fill(value);
      await expect(field).toBeFocused();
    }

    // Match WebKit's value update and event sequence for the native Reset.
    for (const field of [time, start, deadline]) {
      await field.focus();
      await field.evaluate((input: HTMLInputElement) => {
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
      await expect(field).toHaveValue("");
      await expect(field).not.toBeFocused();
    }
  });
});

// The real label and keyboard switch remain usable in the compact scrolled
// editor immediately after a native date edit, and the result persists.
for (const scheme of ["light", "dark"] as const) {
  test(`compact ${scheme} deadline exposes an operable important switch`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ colorScheme: scheme });
    await button(page, "Aufgabenpool").click();
    await button(page, "Neue Aufgabe").click();
    await page
      .getByLabel("Titel", { exact: true })
      .fill("Urgent compact fixture");
    await button(page, "Weitere Optionen").click();
    const deadline = page.getByLabel("Frist", { exact: true });
    const label = "Wichtig · Vorrang ab 48 Stunden vorher";
    const important = page.getByRole("switch", { name: label });
    // Install bounded, synthetic-only diagnostics before editing. The
    // interaction below retains its fill -> assertion -> click sequence.
    await page.evaluate(() => {
      const events: string[] = [];
      Object.assign(window, { compactSwitchEvents: events });
      for (const kind of [
        "pointerdown",
        "pointerup",
        "click",
        "focusin",
        "focusout",
        "input",
        "change",
      ]) {
        document.addEventListener(
          kind,
          (event) => {
            if (events.length >= 40) return;
            const input = document.querySelector<HTMLInputElement>(
              'input[role="switch"]',
            );
            const target = event.target as HTMLElement;
            const category =
              input && target === input
                ? "switch"
                : input && target.closest("label") === input.closest("label")
                  ? "switch-label"
                  : target instanceof HTMLInputElement
                    ? target.type
                    : target.tagName;
            events.push(
              `${kind}:${category}:checked=${input?.checked ?? "absent"}`,
            );
          },
          true,
        );
      }
    });
    await deadline.fill("2027-01-30");
    // Click the visible label as a user would; this also ends date editing.
    await expect(important).not.toBeChecked();
    try {
      await page.getByText(label, { exact: true }).click();
      await expect(important).toBeChecked();
    } catch (error) {
      const events = await page.evaluate(
        () =>
          (window as unknown as { compactSwitchEvents: string[] })
            .compactSwitchEvents,
      );
      console.info("Compact switch event order:", events.join(" | "));
      throw error;
    }
    const activation = await page.evaluate(
      () =>
        (window as unknown as { compactSwitchEvents: string[] })
          .compactSwitchEvents,
    );
    // The real native label forwarding must reach the checkbox, not merely
    // change the React state via a synthetic test shortcut.
    expect(activation.some((event) => event.startsWith("click:switch:"))).toBe(
      true,
    );
    expect(
      activation.some((event) =>
        event.startsWith("change:switch:checked=true"),
      ),
    ).toBe(true);
    await expect(deadline).toHaveValue("2027-01-30");
    await important.focus();
    await important.press("Space");
    await expect(important).not.toBeChecked();
    await important.press("Space");
    await expect(important).toBeChecked();
    await button(page, "Zum Aufgabenpool hinzufügen").click();
    const task = page
      .locator(".tile")
      .filter({ hasText: "Urgent compact fixture" });
    await expect(task.getByText(/Letzter Tag/)).toBeVisible();
    await expect(task.locator("svg.lucide-triangle-alert")).toBeVisible();
    await page.reload();
    await button(page, "Aufgabenpool").click();
    await expect(task.getByText(/Letzter Tag/)).toBeVisible();
    await task.getByText("Urgent compact fixture", { exact: true }).click();
    await button(page, "Bearbeiten").click();
    await expect(important).toBeChecked();
    await expect(deadline).toHaveValue("2027-01-30");
  });
}
