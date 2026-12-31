import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function prepareGoal(page: Page) {
  await button(page, "Einstellungen").click();
  const permanent = page.getByRole("switch", {
    name: "Rückgängig ohne Zeitlimit",
  });
  await permanent.click();
  await expect(permanent).toBeChecked();
  await button(page, "Vorsätze").click();
  await button(page, "Neuer Vorsatz").click();
  await page.getByLabel("Titel", { exact: true }).fill("Training");
  await page.getByLabel("Einheiten als Standard").selectOption("3");
  await button(page, "Speichern").click();
  await button(page, "Aktuell").click();
  await page.getByText("Training", { exact: true }).click();
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`T07 T16 T19 ${colorScheme} notification stack respects the compact layout`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.emulateMedia({ colorScheme });
    await page.goto("./");
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "120%"),
    );
    await prepareGoal(page);
    await button(page, "Einheit abgeschlossen").click();
    await expect(page.getByText("1 von 3 Einheiten")).toBeVisible();
    await button(page, "Nächste Aufgabe").click();
    await button(page, "Aufgabe ziehen").click();

    const region = page.getByRole("region", { name: "Meldungen" });
    const first = region.getByRole("group", { name: "Einheit abgeschlossen" });
    const second = region.getByRole("group", {
      name: "Keine Aufgaben mehr vorgeplant",
    });
    await expect(first.getByRole("status")).toBeVisible();
    await expect(second.getByRole("status")).toBeVisible();
    const background =
      colorScheme === "dark" ? "rgb(26, 48, 43)" : "rgb(255, 255, 255)";
    const foreground =
      colorScheme === "dark" ? "rgb(239, 250, 245)" : "rgb(20, 55, 46)";
    for (const row of [first, second]) {
      await expect(row).toHaveCSS("background-color", background);
      await expect(row.getByRole("status")).toHaveCSS("color", foreground);
      await expect(row.getByRole("button", { name: "Schließen" })).toHaveCSS(
        "width",
        "44px",
      );
    }
    const header = (await page.locator("header").boundingBox())!;
    const stack = (await region.boundingBox())!;
    const a = (await first.boundingBox())!;
    const b = (await second.boundingBox())!;
    const main = (await page.getByRole("main").boundingBox())!;
    expect(stack.y).toBeGreaterThanOrEqual(header.y + header.height - 1);
    expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
    expect(b.y + b.height).toBeLessThanOrEqual(stack.y + stack.height + 1);
    expect(main.y).toBeGreaterThanOrEqual(stack.y + stack.height - 1);
    for (const row of [a, b]) {
      expect(row.x).toBeGreaterThanOrEqual(0);
      expect(row.x + row.width).toBeLessThanOrEqual(320);
    }
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);

    // Dismiss a queued informational notice without dismissing the undo.
    await second.getByRole("button", { name: "Schließen" }).click();
    await expect(second).toHaveCount(0);
    await first.getByRole("button", { name: "Rückgängig" }).click();
    await expect(region).toHaveCount(0);
    await expect(page.getByText("0 von 3 Einheiten")).toBeVisible();
  });
}

test("T16 dismissing a queued inverse retains the newer actionable inverse", async ({
  page,
}) => {
  await page.goto("./");
  await prepareGoal(page);
  for (const n of [1, 2]) {
    await button(page, "Einheit abgeschlossen").click();
    await expect(page.getByText(n + " von 3 Einheiten")).toBeVisible();
  }
  const region = page.getByRole("region", { name: "Meldungen" });
  const units = region.getByRole("group", { name: "Einheit abgeschlossen" });
  await expect(units).toHaveCount(2);
  await expect(
    units.first().getByRole("button", { name: "Rückgängig" }),
  ).toHaveCount(1);
  await expect(
    units.last().getByRole("button", { name: "Rückgängig" }),
  ).toHaveCount(0);
  await units.last().getByRole("button", { name: "Schließen" }).click();
  await expect(units).toHaveCount(1);
  await units.first().getByRole("button", { name: "Rückgängig" }).click();
  await expect(page.getByText("1 von 3 Einheiten")).toBeVisible();
  await expect(region).toHaveCount(0);
});

test("T07 a non-undo notification still expires automatically", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-30T12:00:00+01:00") });
  await page.goto("./");
  await button(page, "Nächste Aufgabe").click();
  await button(page, "Aufgabe ziehen").click();
  const region = page.getByRole("region", { name: "Meldungen" });
  await expect(region.getByRole("status")).toHaveText(
    "Keine Aufgaben mehr vorgeplant",
  );
  await page.clock.fastForward(3100);
  await expect(region).toHaveCount(0);
});
