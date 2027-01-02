import { skipFirstTour } from "./first-tour";
import { test, expect, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function prepareMatches(page: Page, count = 1) {
  await button(page, "Aufgabenpool").click();
  for (let n = 1; n <= count; n++) {
    await button(page, "Neue Aufgabe").click();
    await page
      .getByLabel("Titel", { exact: true })
      .fill("Matching fixture " + n);
    await button(page, "Zum Aufgabenpool hinzufügen").click();
    const planned = page.getByRole("group", {
      name: "Aufgabe zum Aufgabenpool hinzugefügt",
    });
    await planned.getByRole("button", { name: "Schließen" }).click();
    // Closing starts the real Fade exit; the disabled old row remains until
    // onExited. Start the next fixture only once that row is actually gone.
    await expect(planned).toHaveCount(0);
  }
  await button(page, "Aktuell").click();
}

async function acceptMatch(page: Page, n: number) {
  await button(page, "Passende Aufgabe finden").click();
  await button(page, `„Matching fixture ${n}“ übernehmen`).click();
}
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
  await page.getByLabel("Standardziel (Anzahl)").selectOption("3");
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
    await skipFirstTour(page);
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "120%"),
    );
    await prepareMatches(page);
    await prepareGoal(page);
    const before = (await page.getByRole("main").boundingBox())!;
    await button(page, "Einheit abgeschlossen").click();
    await expect(page.getByText("1 von 3 Einheiten")).toBeVisible();
    await acceptMatch(page, 1);

    const region = page.getByRole("region", { name: "Meldungen" });
    const first = region.getByRole("group", { name: "Einheit abgeschlossen" });
    const second = region.getByRole("group", {
      name: "Aufgabe zu „Aktuell“ hinzugefügt",
    });
    await expect(first.getByRole("status")).toBeVisible();
    await expect(second.getByRole("status")).toBeVisible();
    const background =
      colorScheme === "dark" ? "rgb(38, 42, 39)" : "rgb(255, 255, 255)";
    const foreground =
      colorScheme === "dark" ? "rgb(240, 242, 239)" : "rgb(37, 43, 41)";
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
  await skipFirstTour(page);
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
  await skipFirstTour(page);
  await prepareMatches(page);
  await acceptMatch(page, 1);
  const region = page.getByRole("region", { name: "Meldungen" });
  await expect(region.getByRole("status")).toHaveText(
    "Aufgabe zu „Aktuell“ hinzugefügt",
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
  await skipFirstTour(page);
  await prepareMatches(page, 2);
  // Control the entire inter-arrival interval, including the second actual
  // dialog interaction; CI wall time must not consume the toast lifetime.
  await page.clock.pauseAt(new Date("2027-01-30T12:05:00+01:00"));
  // This case is specifically unpaused expiry. A mouse click can leave
  // the pointer over a newly revealed toast and MUI then resumes at half
  // the duration. Keep the pointer outside the board and use real keyboard
  // activation for both matching dialogs (pointer cases are covered above).
  await page.mouse.move(0, 0);
  const matchByKeyboard = async (n: number) => {
    await button(page, "Passende Aufgabe finden").press("Enter");
    await button(page, `„Matching fixture ${n}“ übernehmen`).press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };
  await page.evaluate(() => {
    const trace: string[] = [];
    Object.assign(window, { toastTimerEvents: trace });
    for (const kind of ["mouseenter", "mouseleave", "focusin", "focusout"]) {
      document.addEventListener(
        kind,
        (event) => {
          if (
            trace.length < 24 &&
            event.target instanceof Element &&
            event.target.closest(".MuiSnackbar-root")
          )
            trace.push(kind + ":toast");
        },
        true,
      );
    }
    for (const kind of ["focus", "blur"])
      window.addEventListener(kind, (event) => {
        if (event.target === window && trace.length < 24)
          trace.push(kind + ":window");
      });
  });
  const region = page.getByRole("region", { name: "Meldungen" });
  const messages = region.getByRole("group", {
    name: "Aufgabe zu „Aktuell“ hinzugefügt",
  });
  await matchByKeyboard(1);
  await expect(messages).toHaveCount(1);
  await page.clock.runFor(1500);
  await matchByKeyboard(2);
  await expect(messages).toHaveCount(2);
  try {
    // Split each original 1800ms advance at its expiry/exit boundary so
    // React can commit the Fade exit before its timer advances. The total
    // controlled intervals and coexistence assertions stay identical.
    await page.clock.runFor(1600);
    await page.clock.runFor(200);
    await expect(messages).toHaveCount(1);
    await expect(
      messages.getByRole("button", { name: "Schließen" }),
    ).toBeEnabled();
    await page.clock.runFor(1400);
    await page.clock.runFor(400);
    await expect(region).toHaveCount(0);
  } catch (error) {
    const trace = await page.evaluate(
      () =>
        (window as unknown as { toastTimerEvents: string[] }).toastTimerEvents,
    );
    throw new Error(
      "Unpaused toast expiry fixture interaction trace: " +
        JSON.stringify(trace),
      { cause: error },
    );
  }
});

test("T16 older undo toast expires independently while the newer one stays actionable", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2027-01-30T12:00:00+01:00") });
  await page.goto("./");
  await skipFirstTour(page);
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

test("T19 the permanent toast leaves covered compact board controls reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("./");
  await skipFirstTour(page);
  await prepareGoal(page);
  const region = page.getByRole("region", { name: "Meldungen" });
  await page.mouse.move(0, 0);
  await expect(region).toHaveCount(0);
  const main = page.getByRole("main");
  const target = button(page, "Für diese Woche aussetzen");

  // Fit this short board into the viewport with its last action just above the
  // footer. Without an overlay the action needs no scroll to be usable.
  for (let i = 0; i < 3; i++) {
    await main.evaluate((element) => (element.scrollTop = 0));
    const board = (await main.boundingBox())!;
    const action = (await target.boundingBox())!;
    await page.setViewportSize({
      width: 320,
      height: Math.round(
        page.viewportSize()!.height +
          action.y +
          action.height +
          52 -
          (board.y + board.height),
      ),
    });
  }
  await main.evaluate((element) => (element.scrollTop = 0));
  const before = (await main.boundingBox())!;
  const actionBefore = (await target.boundingBox())!;
  expect(actionBefore.y + actionBefore.height).toBeLessThan(
    before.y + before.height,
  );
  expect(
    await main.evaluate(
      (element) => element.scrollHeight - element.clientHeight,
    ),
  ).toBeLessThanOrEqual(2);

  await button(page, "Einheit abgeschlossen").click();
  const undo = region.getByRole("button", { name: "Rückgängig" });
  await expect(undo).toBeVisible();
  expect(await main.boundingBox()).toEqual(before);
  await main.evaluate((element) => (element.scrollTop = 0));
  const overlay = (await region.boundingBox())!;
  const covered = (await target.boundingBox())!;
  expect(covered.y + covered.height).toBeGreaterThan(overlay.y);
  expect(covered.y).toBeLessThan(overlay.y + overlay.height);

  // Keyboard focus must reveal the otherwise-covered action. The pointer hit
  // test proves it is actually reachable, not merely deemed visible by CSS.
  await page.keyboard.press("Tab");
  await target.evaluate((element) => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    (element as HTMLElement).focus({ preventScroll: true });
  });
  await expect(target).toBeFocused();
  const reachable = () =>
    target.evaluate((element) => {
      const box = element.getBoundingClientRect();
      return element.contains(
        document.elementFromPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        ),
      );
    });
  await expect.poll(reachable).toBe(true);
  await expect(undo).toBeVisible();

  // A pointer/touch user can also pan the board without dismissing the toast.
  await target.evaluate((element) => (element as HTMLElement).blur());
  await main.evaluate((element) => (element.scrollTop = 0));
  await page.mouse.move(before.x + before.width / 2, before.y + 12);
  await page.mouse.wheel(0, 500);
  await expect.poll(reachable).toBe(true);
  await target.click();
  await expect(region.getByRole("group", { name: "Ausgesetzt" })).toBeVisible();
  await expect(
    region.getByRole("group", { name: "Einheit abgeschlossen" }),
  ).toBeVisible();
});
