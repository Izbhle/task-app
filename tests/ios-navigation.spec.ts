import { expect, test, type Page } from "@playwright/test";
import { skipFirstTour } from "./first-tour";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function checkLayout(page: Page, hasFooter = true) {
  const nav = page.getByRole("navigation");
  const tabs = nav.getByRole("button");
  await expect(tabs).toHaveCount(4);
  const geometry = await nav.evaluate((bar) => {
    const bounds = bar.getBoundingClientRect();
    const footer = document.querySelector("footer")?.getBoundingClientRect();
    const controls = Array.from(bar.querySelectorAll("button")).map(
      (button) => {
        const rect = button.getBoundingClientRect();
        return {
          x: rect.x,
          right: rect.right,
          y: rect.y,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          scrollWidth: button.scrollWidth,
          clientWidth: button.clientWidth,
        };
      },
    );
    return {
      top: bounds.top,
      bottom: bounds.bottom,
      left: bounds.left,
      right: bounds.right,
      height: bounds.height,
      footerBottom: footer?.bottom,
      controls,
      viewport: innerHeight,
      docWidth: document.body.scrollWidth,
      viewportWidth: innerWidth,
    };
  });
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewport + 1);
  if (hasFooter)
    expect(geometry.footerBottom!).toBeLessThanOrEqual(geometry.top + 1);
  else expect(geometry.footerBottom).toBeUndefined();
  expect(geometry.height).toBeGreaterThanOrEqual(70);
  expect(geometry.docWidth).toBeLessThanOrEqual(geometry.viewportWidth);
  for (const control of geometry.controls) {
    expect(control.width).toBeGreaterThanOrEqual(44);
    expect(control.height).toBeGreaterThanOrEqual(44);
    expect(control.x).toBeGreaterThanOrEqual(geometry.left);
    expect(control.right).toBeLessThanOrEqual(geometry.right + 1);
    expect(control.y).toBeGreaterThanOrEqual(geometry.top);
    expect(control.bottom).toBeLessThanOrEqual(geometry.bottom + 1);
    expect(control.scrollWidth).toBeLessThanOrEqual(control.clientWidth + 1);
  }
  return geometry.height;
}

for (const standalone of [undefined, false, true] as const) {
  test(`navigation treatment is scoped to native standalone=${standalone}`, async ({
    page,
  }) => {
    if (standalone !== undefined) {
      await page.addInitScript(
        (value) => Object.defineProperty(navigator, "standalone", { value }),
        standalone,
      );
    }
    await page.goto("./");
    await skipFirstTour(page);
    const nav = page.getByRole("navigation");
    const bar = nav.locator(".MuiBottomNavigation-root");
    const expectedRadius = standalone === true ? "9999px" : "0px";
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await expect(bar).toHaveCSS("border-top-left-radius", expectedRadius);
      await expect(nav).toHaveCSS(
        "padding-left",
        standalone === true ? "10px" : "0px",
      );
      await expect(bar).toHaveCSS(
        "background-color",
        scheme === "light" ? "rgb(255, 255, 255)" : "rgb(38, 42, 39)",
      );
      await expect(nav).toHaveCSS(
        "background-color",
        standalone === true
          ? scheme === "light"
            ? "rgb(245, 245, 242)"
            : "rgb(27, 30, 28)"
          : scheme === "light"
            ? "rgb(255, 255, 255)"
            : "rgb(38, 42, 39)",
      );
      await expect(nav).toHaveCSS("position", "static");
      for (const selector of ["html", "body"]) {
        await expect(page.locator(selector)).toHaveCSS(
          "overscroll-behavior-y",
          standalone === true ? "none" : "auto",
        );
        await expect(page.locator(selector)).not.toHaveCSS(
          "overflow-y",
          "hidden",
        );
      }
      await expect(page.locator("main")).toHaveCSS(
        "overscroll-behavior-y",
        standalone === true ? "none" : "contain",
      );
      await expect(page.locator("main")).toHaveCSS("overflow-y", "auto");
      expect(await checkLayout(page)).toBeCloseTo(71, 0);
    }
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        for (const name of ["Aktuell", "Aufgabenpool", "Archiv", "Vorsätze"]) {
          const selected = button(page, name);
          await selected.click();
          await expect(selected).toHaveAttribute("aria-current", "page");
          await expect(
            nav.locator(".MuiBottomNavigationAction-root.Mui-selected"),
          ).toHaveCount(1);
          const radius = standalone === true ? "9999px" : "0px";
          for (const corner of [
            "border-top-left-radius",
            "border-top-right-radius",
            "border-bottom-left-radius",
            "border-bottom-right-radius",
          ]) {
            await expect(selected).toHaveCSS(corner, radius);
            // Check the actual unselected root rather than its label/icon.
            await expect(
              nav
                .locator(".MuiBottomNavigationAction-root:not(.Mui-selected)")
                .first(),
            ).toHaveCSS(
              corner,
              standalone === true && width >= 360 ? "20px" : "0px",
            );
          }
          await checkLayout(page, name !== "Archiv");
        }
      }
    }
    await button(page, "Aktuell").click();
    await expect(button(page, "Aktuell")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await button(page, "Aufgabenpool").focus();
    await expect(button(page, "Aufgabenpool")).toBeFocused();
    await button(page, "Aufgabenpool").press("Enter");
    await expect(
      page.getByRole("heading", { name: "Aufgabenpool", level: 1 }),
    ).toBeVisible();
    await expect(button(page, "Aufgabenpool")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await button(page, "Neue Aufgabe").click();
    await page.getByLabel("Titel", { exact: true }).fill("Synthetic nav task");
    await button(page, "Zum Aufgabenpool hinzufügen").click();
    const toast = page.getByRole("group", {
      name: "Aufgabe zum Aufgabenpool hinzugefügt",
    });
    await expect(toast).toBeVisible();
    const toastBox = await toast.boundingBox();
    const footerBox = await page.locator("footer").boundingBox();
    expect(toastBox!.y + toastBox!.height).toBeLessThanOrEqual(
      footerBox!.y + 1,
    );
    await expect(button(page, "Neue Aufgabe")).toBeVisible();
    await page.setViewportSize({ width: 320, height: 640 });
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "120%"),
    );
    await expect(bar).toHaveCSS("border-top-left-radius", "0px");
    await checkLayout(page);
    await button(page, "Einstellungen").click();
    await page.getByRole("combobox", { name: "Sprache" }).selectOption("en");
    await button(page, "Back to board").click();
    await expect(bar).toHaveCSS("border-top-left-radius", "0px");
    await expect(button(page, "Task pool")).toHaveAttribute(
      "aria-current",
      "page",
    );
    await checkLayout(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await expect(bar).toHaveCSS("border-top-left-radius", expectedRadius);
    await checkLayout(page);
  });
}

test("installed iOS cue remains a real focusable destination", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("./");
  await button(page, "Einführung starten").click();
  const target = button(page, "Aufgabenpool");
  await expect(target).toHaveAttribute("data-tour-target", "Vorgeplant");
  await expect(target).toHaveCSS("animation-name", "tour-destination-pulse");
  await expect(target).toBeFocused();
  await target.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Aufgabenpool", level: 1 }),
  ).toBeVisible();
  await expect(target).not.toHaveAttribute("data-tour-target", /./);
  await checkLayout(page);
});

test("installed iOS retains real board scrolling with stable normal-flow chrome", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await page.setViewportSize({ width: 390, height: 640 });
  await page.goto("./");
  await skipFirstTour(page);
  await button(page, "Einstellungen").click();
  const main = page.locator("main");
  const header = page.locator("header");
  const nav = page.getByRole("navigation");
  const initialHeader = await header.boundingBox();
  const initialNav = await nav.boundingBox();
  const maximum = await main.evaluate(
    (element) => element.scrollHeight - element.clientHeight,
  );
  expect(maximum).toBeGreaterThan(0);
  await main.hover();
  await page.mouse.wheel(0, 10000);
  await expect
    .poll(() => main.evaluate((element) => element.scrollTop))
    .toBeCloseTo(maximum, 0);
  await page.mouse.wheel(0, 400);
  await expect
    .poll(() => main.evaluate((element) => element.scrollTop))
    .toBeCloseTo(maximum, 0);
  expect(await header.boundingBox()).toEqual(initialHeader);
  expect(await nav.boundingBox()).toEqual(initialNav);
  await page.mouse.wheel(0, -10000);
  await expect
    .poll(() => main.evaluate((element) => element.scrollTop))
    .toBe(0);
  await page.mouse.wheel(0, -400);
  await expect
    .poll(() => main.evaluate((element) => element.scrollTop))
    .toBe(0);
  expect(await header.boundingBox()).toEqual(initialHeader);
  expect(await nav.boundingBox()).toEqual(initialNav);
  await button(page, "Zurück zum Board").click();
  await checkLayout(page);
});
