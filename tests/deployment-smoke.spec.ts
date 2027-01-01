import { skipFirstTour } from "./first-tour";
import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

test.skip(
  !process.env.DEPLOYMENT_SMOKE,
  "Exact composed-site smoke is run before deployment",
);
type Receipt = {
  prod: { tag: string; bootstrap?: boolean };
  test: { tag: string } | null;
};
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: true });
async function openSettings(page: Page, tag: string) {
  await button(page, "Einstellungen").click();
  await expect(page.getByText("App-Version " + tag)).toBeVisible();
  await expect(page.getByText("Offline verfügbar")).toBeVisible();
}
async function plan(page: Page, title: string) {
  await button(page, "Zurück zum Board").click();
  await button(page, /^(Vorgeplant|Aufgabenpool)$/).click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  await button(page, /^(Einplanen|Zum Aufgabenpool hinzufügen)$/).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText(title, { exact: true })).toBeVisible();
}
test("exact composed site serves both receipt versions and runs offline independently", async ({
  page,
  context,
}) => {
  const receipt: Receipt = JSON.parse(
    await readFile(join(process.env.SITE_DIR!, "deployment.json"), "utf8"),
  );
  await page.goto("./");
  await skipFirstTour(page);
  await openSettings(page, receipt.prod.tag);
  const prodManifest = await (
    await page.request.get("./manifest.webmanifest")
  ).json();
  expect(prodManifest).toMatchObject({
    id: "/task-app/",
    scope: "/task-app/",
    start_url: "/task-app/",
  });
  await plan(page, "Disposable prod fixture");
  if (receipt.test) {
    // Reload with the actual retained production controller active before
    // opening the candidate for the first time.
    await page.reload();
    const candidate = await context.newPage();
    await candidate.goto("./test/");
    await skipFirstTour(candidate);
    await expect(candidate.locator("header")).toContainText("TEST");
    await openSettings(candidate, receipt.test.tag);
    expect(
      await (await candidate.request.get("./test/manifest.webmanifest")).json(),
    ).toMatchObject({
      id: "/task-app/test/",
      scope: "/task-app/test/",
      start_url: "/task-app/test/",
    });
    await plan(candidate, "Disposable test fixture");
    await button(candidate, /^(Vorgeplant|Aufgabenpool)$/).click();
    await expect(candidate.getByText("Disposable prod fixture")).toHaveCount(0);
    await candidate.close();
  } else {
    expect((await page.request.get("./test/")).status()).toBe(404);
  }
  await context.setOffline(true);
  await page.close();
  const stable = await context.newPage();
  await stable.goto("./");
  await button(stable, /^(Vorgeplant|Aufgabenpool)$/).click();
  await expect(stable.getByText("Disposable prod fixture")).toBeVisible();
  await expect(stable.getByText("Disposable test fixture")).toHaveCount(0);
  await openSettings(stable, receipt.prod.tag);
  if (receipt.test) {
    const candidate = await context.newPage();
    await candidate.goto("./test/");
    await expect(candidate.locator("header")).toContainText("TEST");
    await button(candidate, /^(Vorgeplant|Aufgabenpool)$/).click();
    await expect(candidate.getByText("Disposable test fixture")).toBeVisible();
    await openSettings(candidate, receipt.test.tag);
    expect(
      await candidate.evaluate(async () =>
        (await navigator.serviceWorker.getRegistrations())
          .map((r) => new URL(r.scope).pathname)
          .sort(),
      ),
    ).toEqual(["/task-app/", "/task-app/test/"]);
  }
});
