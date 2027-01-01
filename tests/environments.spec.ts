import { skipFirstTour } from "./first-tour";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
async function plan(page: Page, title: string) {
  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await button(page, "Zum Aufgabenpool hinzufügen").click();
}

test("prod and test coexist under one origin and stay independent offline", async ({
  page,
  context,
}) => {
  await page.goto("./");
  await skipFirstTour(page);
  await plan(page, "Production fixture");
  await button(page, "Einstellungen").click();
  await expect(page.getByText("Offline verfügbar")).toBeVisible();

  const candidate = await context.newPage();
  await candidate.goto("./test/");
  await skipFirstTour(candidate);
  await expect(candidate.locator("header")).toContainText("TEST");
  const prodManifest = await (
    await page.request.get("./manifest.webmanifest")
  ).json();
  const testManifest = await (
    await candidate.request.get("./test/manifest.webmanifest")
  ).json();
  expect(prodManifest).toMatchObject({
    id: "/task-app/",
    scope: "/task-app/",
    start_url: "/task-app/",
  });
  expect(testManifest).toMatchObject({
    id: "/task-app/test/",
    scope: "/task-app/test/",
    start_url: "/task-app/test/",
  });
  expect(testManifest.name).toContain("TEST");
  const script = await page.locator("script[type=module]").getAttribute("src");
  expect(script).toBeTruthy();
  expect(
    await candidate.locator("script[type=module]").getAttribute("src"),
  ).toBe(script);
  expect(await (await page.request.get(script!)).body()).toEqual(
    await (
      await candidate.request.get("./test/" + script!.replace(/^\.\//, ""))
    ).body(),
  );
  expect(await (await page.request.get("./icon-192.png")).body()).not.toEqual(
    await (await candidate.request.get("./test/icon-192.png")).body(),
  );

  await button(candidate, "Aufgabenpool").click();
  await expect(candidate.getByText("Production fixture")).toHaveCount(0);
  await plan(candidate, "Synthetic candidate");
  await button(candidate, "Einstellungen").click();
  await expect(candidate.getByText("App-Version v0.0.0")).toBeVisible();
  await expect(candidate.getByText("Offline verfügbar")).toBeVisible();
  await candidate.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await expect(candidate.getByText("App version v0.0.0")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Sprache" })).toBeVisible();

  const registrations = await candidate.evaluate(async () =>
    (await navigator.serviceWorker.getRegistrations())
      .map((r) => new URL(r.scope).pathname)
      .sort(),
  );
  expect(registrations).toEqual(["/task-app/", "/task-app/test/"]);
  const cacheNames = await candidate.evaluate(() => caches.keys());
  expect(
    cacheNames.some((name) => name.startsWith("izbhle-task-app-precache")),
  ).toBe(true);
  expect(
    cacheNames.some((name) => name.startsWith("izbhle-task-app-test-precache")),
  ).toBe(true);
  await context.setOffline(true);
  await candidate.close();
  await page.close();
  const prod = await context.newPage();
  await prod.goto("./");
  await button(prod, "Aufgabenpool").click();
  await expect(prod.getByText("Production fixture")).toBeVisible();
  await expect(prod.getByText("Synthetic candidate")).toHaveCount(0);
  const offlineTest = await context.newPage();
  await offlineTest.goto("./test/");
  await expect(offlineTest.locator("header")).toContainText("TEST");
  await button(offlineTest, "Task pool").click();
  await expect(offlineTest.getByText("Synthetic candidate")).toBeVisible();
  await expect(offlineTest.getByText("Production fixture")).toHaveCount(0);
});

test("wrong environment config fails closed before opening a workspace", async ({
  page,
}) => {
  await page.route("**/task-app/test/", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      'name="task-app-environment" content="test"',
      'name="task-app-environment" content="prod"',
    );
    await route.fulfill({ response, body });
  });
  await page.goto("./test/");
  await expect(page.getByRole("alert")).toContainText("No data opened");
  await expect(page.getByRole("heading", { name: "Aktuell" })).toHaveCount(0);
});
