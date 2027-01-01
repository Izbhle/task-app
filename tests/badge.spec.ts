import { expect, test, type Page } from "@playwright/test";
import { skipFirstTour } from "./first-tour";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const badgeLabel = "Kritische Aufgaben am App-Symbol anzeigen";
const action = "Berechtigung für Hinweiszahlen erlauben";

async function install(
  page: Page,
  initial: NotificationPermission,
  outcome: NotificationPermission,
  supported = true,
) {
  await page.addInitScript(
    ({ initial, outcome, supported }) => {
      let permission = initial;
      const calls: string[] = [];
      let defer = false;
      let settle: ((succeed: boolean) => void) | undefined;
      async function write(label: string) {
        calls.push(label);
        if (!defer) return;
        defer = false;
        await new Promise<void>((resolve, reject) => {
          settle = (succeed) => {
            settle = undefined;
            if (succeed) resolve();
            else reject(new Error("synthetic badge failure"));
          };
        });
      }
      Object.defineProperty(globalThis, "__badgeFixture", {
        value: {
          calls,
          setPermission: (value: NotificationPermission) => {
            permission = value;
          },
          deferNext: () => {
            defer = true;
          },
          settle: (success: boolean) => {
            if (!settle) throw new Error("no pending badge operation");
            settle(success);
          },
        },
      });
      Object.defineProperty(globalThis, "Notification", {
        configurable: true,
        value: {
          get permission() {
            return permission;
          },
          requestPermission: async () => {
            calls.push("request");
            permission = outcome;
            return permission;
          },
        },
      });
      Object.defineProperty(navigator, "setAppBadge", {
        configurable: true,
        value: supported
          ? async (count: number) => {
              await write("set:" + count);
            }
          : undefined,
      });
      Object.defineProperty(navigator, "clearAppBadge", {
        configurable: true,
        value: supported
          ? async () => {
              await write("clear");
            }
          : undefined,
      });
    },
    { initial, outcome, supported },
  );
}

type Fixture = {
  calls: string[];
  setPermission: (value: NotificationPermission) => void;
  deferNext: () => void;
  settle: (success: boolean) => void;
};
const calls = (page: Page) =>
  page.evaluate(() =>
    (
      globalThis as typeof globalThis & { __badgeFixture: Fixture }
    ).__badgeFixture.calls.slice(),
  );

async function settings(page: Page) {
  await button(page, "Einstellungen").click();
}
async function toggle(page: Page) {
  await page.getByText(badgeLabel, { exact: true }).click();
}

async function task(page: Page, title: string, urgent: boolean) {
  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
  if (urgent) {
    await button(page, "Weitere Optionen").click();
    const deadline = page.getByLabel("Frist", { exact: true });
    await deadline.fill("2027-01-30");
    await deadline.blur();
    await expect(deadline).toHaveValue("2027-01-30");
    await page
      .getByText("Wichtig · Vorrang ab 48 Stunden vorher", { exact: true })
      .click();
    await expect(
      page.getByRole("switch", {
        name: "Wichtig · Vorrang ab 48 Stunden vorher",
      }),
    ).toBeChecked();
  }
  await button(page, "Zum Aufgabenpool hinzufügen").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test("explicit badge action recovers an already-enabled preference and counts only critical tasks", async ({
  page,
}) => {
  await install(page, "default", "granted");
  await page.clock.install({ time: new Date("2027-01-30T12:00:00+01:00") });
  await page.goto("./");
  await skipFirstTour(page);
  await task(page, "Ordinary fixture", false);
  await task(page, "Critical one", true);
  await task(page, "Critical two", true);
  await settings(page);
  await expect(
    page.getByText("Hinweiszahlen am App-Symbol sind ausgeschaltet."),
  ).toBeVisible();
  expect(await calls(page)).toEqual([]);
  await toggle(page);
  await expect(page.getByRole("switch", { name: badgeLabel })).toBeChecked();
  await expect(button(page, action)).toBeVisible();
  expect(await calls(page)).toEqual([]);
  await page.reload();
  await settings(page);
  await expect(page.getByRole("switch", { name: badgeLabel })).toBeChecked();
  await expect(button(page, action)).toBeVisible();
  expect(await calls(page)).toEqual([]);
  await button(page, action).click();
  await expect(
    page.getByText(/Berechtigung für Hinweiszahlen erteilt/),
  ).toBeVisible();
  await expect.poll(() => calls(page)).toEqual(["request", "set:2"]);
  await expect(button(page, action)).toHaveCount(0);
  await toggle(page);
  await expect(
    page.getByRole("switch", { name: badgeLabel }),
  ).not.toBeChecked();
  await expect.poll(() => calls(page)).toEqual(["request", "set:2", "clear"]);
  await toggle(page);
  await expect
    .poll(() => calls(page))
    .toEqual(["request", "set:2", "clear", "set:2"]);
  await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
  await expect(page.getByText(/Badge permission granted/)).toBeVisible();
  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await expect
    .poll(() => calls(page))
    .toEqual(["request", "set:2", "clear", "set:2", "clear"]);
});

test("denial is explicit, never retried automatically, and OS permission recovery refreshes", async ({
  page,
}) => {
  await install(page, "default", "denied");
  await page.goto("./");
  await skipFirstTour(page);
  await settings(page);
  await toggle(page);
  await button(page, action).click();
  await expect(page.getByText(/Mitteilungen sind nicht erlaubt/)).toBeVisible();
  await expect(button(page, action)).toHaveCount(0);
  expect(await calls(page)).toEqual(["request"]);
  await toggle(page);
  await toggle(page);
  await expect(page.getByText(/Mitteilungen sind nicht erlaubt/)).toBeVisible();
  expect(await calls(page)).toEqual(["request"]);
  await page.evaluate(() => {
    (
      globalThis as typeof globalThis & { __badgeFixture: Fixture }
    ).__badgeFixture.setPermission("granted");
    window.dispatchEvent(new Event("focus"));
  });
  await expect(
    page.getByText(/Berechtigung für Hinweiszahlen erteilt/),
  ).toBeVisible();
  await expect.poll(() => calls(page)).toEqual(["request", "clear"]);
});

test("granted permission needs no prompt and unsupported/TEST never expose a permission action", async ({
  page,
  context,
}) => {
  await install(page, "granted", "granted");
  await page.goto("./");
  await skipFirstTour(page);
  await settings(page);
  await toggle(page);
  await expect(
    page.getByText(/Berechtigung für Hinweiszahlen erteilt/),
  ).toBeVisible();
  await expect.poll(() => calls(page)).toEqual(["clear"]);
  await expect(button(page, action)).toHaveCount(0);
  const unsupported = await context.newPage();
  await install(unsupported, "default", "granted", false);
  await unsupported.goto("./");
  await settings(unsupported);
  await expect(
    unsupported.getByRole("switch", { name: badgeLabel }),
  ).toBeDisabled();
  await expect(
    unsupported.getByText(
      "Hinweiszahlen am App-Symbol sind hier nicht verfügbar.",
    ),
  ).toBeVisible();
  await expect(button(unsupported, action)).toHaveCount(0);
  expect(await calls(unsupported)).toEqual([]);
  const candidate = await context.newPage();
  await install(candidate, "default", "granted");
  await candidate.goto("./test/");
  await skipFirstTour(candidate);
  await settings(candidate);
  await expect(
    candidate.getByRole("switch", { name: badgeLabel }),
  ).toBeDisabled();
  await expect(button(candidate, action)).toHaveCount(0);
  expect(await calls(candidate)).toEqual([]);
});

test("badge writes serialize and a failed current write retries only on foreground", async ({
  page,
}) => {
  await install(page, "granted", "granted");
  await page.clock.install({ time: new Date("2027-01-30T12:00:00+01:00") });
  await page.goto("./");
  await skipFirstTour(page);
  await task(page, "Critical deferred fixture", true);
  await settings(page);
  await expect.poll(() => calls(page)).toEqual(["clear"]);
  const deferNext = () =>
    page.evaluate(() =>
      (
        globalThis as typeof globalThis & { __badgeFixture: Fixture }
      ).__badgeFixture.deferNext(),
    );
  const settle = (success: boolean) =>
    page.evaluate(
      (value) =>
        (
          globalThis as typeof globalThis & { __badgeFixture: Fixture }
        ).__badgeFixture.settle(value),
      success,
    );
  await deferNext();
  await toggle(page);
  await expect.poll(() => calls(page)).toEqual(["clear", "set:1"]);
  await settle(false);
  await expect(
    page.getByText(/Die Hinweiszahl konnte nicht aktualisiert/),
  ).toBeVisible();
  expect(await calls(page)).toEqual(["clear", "set:1"]);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect.poll(() => calls(page)).toEqual(["clear", "set:1", "set:1"]);
  await expect(
    page.getByText(/Berechtigung für Hinweiszahlen erteilt/),
  ).toBeVisible();
  // A disable while the older set is pending must clear only after it
  // settles, even if it rejects. The older failure cannot mask new state.
  await toggle(page);
  await expect
    .poll(() => calls(page))
    .toEqual(["clear", "set:1", "set:1", "clear"]);
  await deferNext();
  await toggle(page);
  await expect
    .poll(() => calls(page))
    .toEqual(["clear", "set:1", "set:1", "clear", "set:1"]);
  await toggle(page);
  await expect(
    page.getByRole("switch", { name: badgeLabel }),
  ).not.toBeChecked();
  expect(await calls(page)).toEqual([
    "clear",
    "set:1",
    "set:1",
    "clear",
    "set:1",
  ]);
  await settle(false);
  await expect
    .poll(() => calls(page))
    .toEqual(["clear", "set:1", "set:1", "clear", "set:1", "clear"]);
  await expect(
    page.getByText("Hinweiszahlen am App-Symbol sind ausgeschaltet."),
  ).toBeVisible();
  await toggle(page);
  await expect(
    page.getByText(/Berechtigung für Hinweiszahlen erteilt/),
  ).toBeVisible();
});
