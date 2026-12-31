import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function prepareGoal(page: Page, keepUndo = true) {
  await button(page, "Einstellungen").click();
  const permanent = page.getByRole("switch", {
    name: "Rückgängig ohne Zeitlimit",
  });
  if (keepUndo) await permanent.click();
  if (keepUndo) await expect(permanent).toBeChecked();
  else await expect(permanent).not.toBeChecked();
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
    const before = (await page.getByRole("main").boundingBox())!;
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
    expect(a.y).toBeGreaterThanOrEqual(b.y + b.height - 1);
    expect(a.y + a.height).toBeLessThanOrEqual(stack.y + stack.height + 1);
    expect(main).toEqual(before);
    expect(stack.y + stack.height).toBeLessThanOrEqual(
      main.y + main.height + 1,
    );
    await expect(region).toHaveCSS("position", "absolute");
    await expect(region).toHaveCSS("pointer-events", "none");
    await expect(first).toHaveCSS("pointer-events", "auto");
    await expect(
      first.getByRole("button", { name: "Rückgängig" }),
    ).toBeVisible();
    for (const row of [a, b]) {
      expect(row.x).toBeGreaterThanOrEqual(0);
      expect(row.x + row.width).toBeLessThanOrEqual(320);
    }
    await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 320);

    // Dismiss a newer informational notice without dismissing the undo.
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
  await page.mouse.move(0, 0);
  await page.clock.runFor(3500);
  await expect(region).toHaveCount(0);
});

test("T07 informational toasts coexist and expire from their own arrival", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-30T12:00:00+01:00") });
  await page.goto("./");
  const region = page.getByRole("region", { name: "Meldungen" });
  const messages = region.getByRole("group", {
    name: "Keine Aufgaben mehr vorgeplant",
  });
  await button(page, "Nächste Aufgabe").click();
  await button(page, "Aufgabe ziehen").click();
  await expect(messages).toHaveCount(1);
  await page.mouse.move(0, 0);
  await page.clock.runFor(1500);
  await button(page, "Nächste Aufgabe").click();
  await button(page, "Aufgabe ziehen").click();
  await expect(messages).toHaveCount(2);
  await page.mouse.move(0, 0);
  await page.clock.runFor(1800);
  await expect(messages).toHaveCount(1);
  await page.clock.runFor(1800);
  await expect(region).toHaveCount(0);
});

test("T16 older undo toast expires independently while the newer one stays actionable", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-30T12:00:00+01:00") });
  await page.goto("./");
  await prepareGoal(page, false);
  const region = page.getByRole("region", { name: "Meldungen" });
  const units = region.getByRole("group", { name: "Einheit abgeschlossen" });
  await button(page, "Einheit abgeschlossen").click();
  await expect(units).toHaveCount(1);
  await page.mouse.move(0, 0);
  await page.clock.runFor(5000);
  await button(page, "Einheit abgeschlossen").click();
  await expect(units).toHaveCount(2);
  await page.mouse.move(0, 0);
  await page.clock.runFor(5500);
  await expect(units).toHaveCount(1);
  await units.getByRole("button", { name: "Rückgängig" }).click();
  await expect(page.getByText("1 von 3 Einheiten")).toBeVisible();
  await expect(region).toHaveCount(0);
});
