import { skipFirstTour } from "./first-tour";
import { expect, test, type Page } from "@playwright/test";

test.use({ serviceWorkers: "block" });
// These tests simulate the HTML of an already-installed version, independently
// of the real worker update lifecycle covered by the deployment scenarios.
test.beforeEach(async ({ context }) => {
  await context.addInitScript(() => {
    if (navigator.serviceWorker) {
      navigator.serviceWorker.register = () =>
        new Promise<ServiceWorkerRegistration>(() => {});
    }
  });
});
const key = "izbhle-task-app.whats-new";
const testKey = "izbhle-task-app-test.whats-new";
async function runningVersion(page: Page, version: string) {
  await page.route(/\/task-app\/(test\/)?$/, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /name="task-app-version" content="[^"]*"/,
      `name="task-app-version" content="${version}"`,
    );
    await route.fulfill({ response, body });
  });
}
const dialog = (page: Page) => page.getByRole("dialog");
test("fresh installs skip the popup; old workspace with no version sees current notes once and can reopen offline", async ({
  page,
  context,
}) => {
  await runningVersion(page, "v0.6.0");
  await page.goto("./");
  await skipFirstTour(page);
  await expect(page.getByRole("heading", { name: "Aktuell" })).toBeVisible();
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), key))
    .toBe("v0.6.0");
  await expect(dialog(page)).toHaveCount(0);
  // Model an existing installation from before version acknowledgements were added.
  await page.evaluate((k) => localStorage.removeItem(k), key);
  await page.reload();
  await expect(dialog(page)).toHaveAccessibleName("Was ist neu in v0.6.0?");
  await expect(dialog(page)).toContainText("Nach einem Update");
  await dialog(page).getByRole("button", { name: "Verstanden" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Aktuell" })).toBeVisible();
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Einstellungen" }).click();
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await context.setOffline(true);
  await page.getByRole("button", { name: "What’s new?" }).click();
  await expect(dialog(page)).toHaveAccessibleName("What’s new in v0.6.0?");
  await expect(dialog(page)).toContainText("After an update");
  await dialog(page).getByRole("button", { name: "Got it" }).click();
});
test("upgrade acknowledgement is independent for test and production, and no-note updates stay quiet", async ({
  page,
  context,
}) => {
  await runningVersion(page, "v0.5.1");
  await page.goto("./");
  await skipFirstTour(page);
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), key))
    .toBe("v0.5.1");
  const candidate = await context.newPage();
  await runningVersion(candidate, "v0.5.1");
  await candidate.goto("./test/");
  await skipFirstTour(candidate);
  await expect
    .poll(() => candidate.evaluate((k) => localStorage.getItem(k), testKey))
    .toBe("v0.5.1");
  await page.unrouteAll();
  await runningVersion(page, "v0.6.1");
  await page.reload();
  await expect(dialog(page)).toHaveAccessibleName("Was ist neu in v0.6.1?");
  await expect(
    dialog(page).getByRole("heading", { name: "v0.6.0", exact: true }),
  ).toBeVisible();
  await dialog(page).getByRole("button", { name: "Verstanden" }).click();
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), key))
    .toBe("v0.6.1");
  expect(
    await candidate.evaluate((k) => localStorage.getItem(k), testKey),
  ).toBe("v0.5.1");
  await candidate.unrouteAll();
  await runningVersion(candidate, "v0.6.0");
  await candidate.reload();
  await expect(dialog(candidate)).toHaveAccessibleName(
    "Was ist neu in v0.6.0?",
  );
  await candidate.keyboard.press("Escape");
  await expect
    .poll(() => candidate.evaluate((k) => localStorage.getItem(k), testKey))
    .toBe("v0.6.0");
  await page.unrouteAll();
  await runningVersion(page, "v0.6.2");
  await page.reload();
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), key))
    .toBe("v0.6.2");
  await expect(dialog(page)).toHaveCount(0);
});

test("a resumed pending onboarding establishes the latest baseline without a competing What's New dialog", async ({
  page,
}) => {
  await runningVersion(page, "v0.7.5");
  await page.goto("./");
  await expect(dialog(page)).toHaveAccessibleName("Willkommen!");
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), key))
    .toBe("v0.7.5");
  await page.getByRole("button", { name: "Einführung starten" }).click();
  await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
    "data-tour-transition",
    "pool",
  );
  // The actual new installation's pending marker must survive a version change,
  // even when a valid old What's New preference already exists.
  await page.unrouteAll();
  await runningVersion(page, "v0.8.0");
  await page.reload();
  await expect(dialog(page)).toHaveCount(1);
  await expect(dialog(page)).toHaveAccessibleName("Willkommen!");
  await expect
    .poll(() => page.evaluate((k) => localStorage.getItem(k), key))
    .toBe("v0.8.0");
  await page.getByRole("button", { name: "Einführung überspringen" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Einstellungen" }).click();
  await page.getByRole("button", { name: "Was ist neu?" }).click();
  await expect(dialog(page)).toHaveAccessibleName("Was ist neu in v0.8.0?");
  await expect(dialog(page)).toContainText("Eine interaktive Einführung");
});
