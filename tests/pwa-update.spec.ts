import { skipFirstTour } from "./first-tour";
import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import {
  cp,
  mkdtemp,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join, resolve, sep } from "node:path";

// Synthetic versions beyond the real changelog avoid coupling update mechanics
// to later release-note additions. The actual generated worker and shell are used.
const first = "v1000.0.0";
const second = "v1000.0.1";
let fixture: string;

test.beforeAll(async () => {
  fixture = await mkdtemp(join(tmpdir(), "task-app-update-"));
  for (const version of [first, second]) {
    const dir = join(fixture, version);
    await mkdir(dir);
    const bundle = join(dir, "bundle");
    await cp(resolve("bundle"), bundle, { recursive: true });
    const index = join(bundle, "index.html");
    const html = await readFile(index, "utf8");
    const entry = html.match(
      /<script type="module" crossorigin src="([^"]+)"/,
    )?.[1];
    if (!entry || !entry.startsWith("./assets/"))
      throw Error("missing build entry");
    const nextEntry = entry.replace(/\.js$/, "-" + version + ".js");
    await rename(join(bundle, entry), join(bundle, nextEntry));
    await writeFile(index, html.replace(entry, nextEntry));
    // Distinct entry filenames AND executable markers model an actual bundle
    // change, not merely a different version label.
    await writeFile(
      join(bundle, nextEntry),
      (await readFile(join(bundle, nextEntry), "utf8")) +
        "\n;globalThis.__taskAppFixtureVersion = " +
        JSON.stringify(version) +
        ";\n",
    );
    for (const name of ["prod", "test"]) {
      execFileSync(process.execPath, [
        "scripts/package-site.mjs",
        "package",
        name,
        version,
        bundle,
        join(dir, name),
      ]);
    }
  }
});
test.afterAll(async () => {
  if (fixture) await rm(fixture, { force: true, recursive: true });
});

const types: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json",
};
async function serve() {
  let version = first;
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url!, "http://127.0.0.1");
      const testPath = url.pathname.startsWith("/task-app/test/");
      const prefix = testPath ? "/task-app/test/" : "/task-app/";
      if (!url.pathname.startsWith(prefix)) throw Error("not found");
      // Production stays on the first version; only TEST receives the update.
      const root = join(
        fixture,
        testPath ? version : first,
        testPath ? "test" : "prod",
      );
      const file = resolve(
        root,
        url.pathname.slice(prefix.length) || "index.html",
      );
      if (!file.startsWith(root + sep)) throw Error("not found");
      const content = await readFile(file);
      res.writeHead(200, {
        "Content-Type": types[extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
      });
      res.end(content);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const prod =
    "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/task-app/";
  return {
    prod,
    candidate: prod + "test/",
    publish: () => {
      version = second;
    },
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const version = (page: Page) => page.locator('meta[name="task-app-version"]');
const bundleVersion = (page: Page) =>
  page.evaluate(
    () =>
      (globalThis as typeof globalThis & { __taskAppFixtureVersion?: string })
        .__taskAppFixtureVersion,
  );
async function open(page: Page, url: string) {
  await page.goto(url);
  await skipFirstTour(page);
  await expect(page.getByRole("heading", { name: "Aktuell" })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // First visits install a worker but do not claim or reload the current page.
  await expect(version(page)).toHaveAttribute("content", first);
  await expect.poll(() => bundleVersion(page)).toBe(first);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Aktuell" })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
}
async function resume(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}
async function waiting(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(async () =>
        Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
      ),
    )
    .toBe(true);
}
async function draft(page: Page, title: string) {
  await button(page, "Aufgabenpool").click();
  await button(page, "Neue Aufgabe").click();
  await page.getByLabel("Titel", { exact: true }).fill(title);
}

test("T18 first installation never reloads simply because its worker becomes ready", async ({
  page,
  context,
}) => {
  const site = await serve();
  try {
    let navigations = 0;
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) navigations++;
    });
    await page.goto(site.candidate);
    await skipFirstTour(page);
    await expect(page.getByRole("heading", { name: "Aktuell" })).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForTimeout(3000);
    expect(navigations).toBe(1);
    await expect(version(page)).toHaveAttribute("content", first);
  } finally {
    await context.close();
    await site.close();
  }
});

test("T18 updates the installed test shell automatically on foreground and keeps prod unchanged", async ({
  page,
  context,
}) => {
  const site = await serve();
  try {
    await open(page, site.candidate);
    const stable = await context.newPage();
    await open(stable, site.prod);
    await page.bringToFront();
    await draft(page, "Saved before update");
    await button(page, "Zum Aufgabenpool hinzufügen").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Let any undo opportunity expire or dismiss without altering the saved task.
    const close = button(page, "Schließen");
    if (await close.isVisible()) await close.click();
    await context.setOffline(true);
    site.publish();
    await resume(page);
    await expect(version(page)).toHaveAttribute("content", first);
    await context.setOffline(false);
    await resume(page);
    await expect(version(page)).toHaveAttribute("content", second, {
      timeout: 15000,
    });
    await expect.poll(() => bundleVersion(page)).toBe(second);
    await expect(page.locator("header")).toContainText("TEST");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await button(page, "Aufgabenpool").click();
    await expect(
      page.getByText("Saved before update", { exact: true }),
    ).toBeVisible();
    await expect(version(stable)).toHaveAttribute("content", first);
    await context.setOffline(true);
    await page.reload();
    await expect(version(page)).toHaveAttribute("content", second);
    await expect.poll(() => bundleVersion(page)).toBe(second);
    await expect(page.locator("header")).toContainText("TEST");
    await button(page, "Aufgabenpool").click();
    await expect(
      page.getByText("Saved before update", { exact: true }),
    ).toBeVisible();
  } finally {
    await context.close();
    await site.close();
  }
});

test("T18 waits for an unsaved draft and another same-environment window, then applies the update", async ({
  page,
  context,
}) => {
  const site = await serve();
  try {
    await open(page, site.candidate);
    await draft(page, "Unsaved draft");
    site.publish();
    await resume(page);
    await waiting(page);
    // Alone in the environment, a dirty client must not activate or reload.
    await page.waitForTimeout(3000);
    await expect(page.getByLabel("Titel", { exact: true })).toHaveValue(
      "Unsaved draft",
    );
    await expect(version(page)).toHaveAttribute("content", first);
    const other = await context.newPage();
    await open(other, site.candidate);
    await page.bringToFront();
    await button(page, "Zum Aufgabenpool hinzufügen").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const close = button(page, "Schließen");
    if (await close.isVisible()) await close.click();
    // An idle client may not activate a worker while another window is present.
    await page.waitForTimeout(3000);
    await expect(version(page)).toHaveAttribute("content", first);
    await expect(version(other)).toHaveAttribute("content", first);
    await expect(
      page.getByText("Unsaved draft", { exact: true }),
    ).toBeVisible();
    await other.close();
    await expect(version(page)).toHaveAttribute("content", second, {
      timeout: 15000,
    });
    await expect.poll(() => bundleVersion(page)).toBe(second);
    await button(page, "Aufgabenpool").click();
    await expect(
      page.getByText("Unsaved draft", { exact: true }),
    ).toBeVisible();
  } finally {
    await context.close();
    await site.close();
  }
});

test("T18 newer informational toast does not remove a pending undo update guard", async ({
  page,
  context,
}) => {
  const site = await serve();
  try {
    await open(page, site.candidate);
    await button(page, "Aufgabenpool").click();
    await button(page, "Neue Aufgabe").click();
    await page
      .getByLabel("Titel", { exact: true })
      .fill("Update match fixture");
    await button(page, "Zum Aufgabenpool hinzufügen").click();
    const planned = page.getByRole("group", {
      name: "Aufgabe zum Aufgabenpool hinzugefügt",
    });
    await planned.getByRole("button", { name: "Schließen" }).click();
    // Closing starts the real Fade exit; the disabled old row remains until
    // onExited. Start the next fixture only once that row is actually gone.
    await expect(planned).toHaveCount(0);
    await button(page, "Einstellungen").click();
    await page
      .getByRole("switch", { name: "Rückgängig ohne Zeitlimit" })
      .click();
    await button(page, "Vorsätze").click();
    await button(page, "Neuer Vorsatz").click();
    await page.getByLabel("Titel", { exact: true }).fill("Training");
    await page.getByLabel("Standardziel (Anzahl)").selectOption("3");
    await button(page, "Speichern").click();
    await button(page, "Aktuell").click();
    await page.getByText("Training", { exact: true }).click();
    await button(page, "Einheit abgeschlossen").click();
    await expect(button(page, "Rückgängig")).toBeVisible();
    await button(page, "Passende Aufgabe finden").click();
    await button(page, "„Update match fixture“ übernehmen").click();
    const info = page.getByRole("group", {
      name: "Aufgabe zu „Aktuell“ hinzugefügt",
    });
    await expect(info).toBeVisible();
    site.publish();
    await resume(page);
    // Resume can restart Snackbar's timer, so focus its dismiss button
    // after foregrounding. Button focus is not itself an update guard.
    // The pending inverse underneath must still block safe activation.
    await page.mouse.move(0, 0);
    await info.getByRole("button", { name: "Schließen" }).focus();
    await waiting(page);
    await page.waitForTimeout(3000);
    await expect(info).toBeVisible();
    await expect(version(page)).toHaveAttribute("content", first);
    await button(page, "Rückgängig").click();
    await expect(version(page)).toHaveAttribute("content", second, {
      timeout: 15000,
    });
    await expect.poll(() => bundleVersion(page)).toBe(second);
    await page.getByText("Training", { exact: true }).click();
    await expect(page.getByText("0 von 3 Einheiten")).toBeVisible();
  } finally {
    await context.close();
    await site.close();
  }
});

test("T18 waits for an in-progress guided practice before auto-updating", async ({
  page,
  context,
}) => {
  const site = await serve();
  try {
    await open(page, site.candidate);
    await button(page, "Einstellungen").click();
    await button(page, "Einführung wiederholen").click();
    await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
      "data-tour-transition",
      "pool",
    );
    site.publish();
    await resume(page);
    await waiting(page);
    await page.waitForTimeout(3000);
    // The pending, user-guided navigation is itself protected from reload.
    await expect(version(page)).toHaveAttribute("content", first);
    await expect(page.locator("[data-tour-transition]")).toHaveAttribute(
      "data-tour-transition",
      "pool",
    );
    await button(page, "Aufgabenpool").click();
    await expect(page.locator("[data-tour-step]")).toHaveAttribute(
      "data-tour-step",
      "pool",
    );
    await button(page, "Neue Aufgabe").click();
    await page.getByLabel("Titel", { exact: true }).fill("Practice only");
    await expect(version(page)).toHaveAttribute("content", first);
    await expect(page.getByLabel("Titel", { exact: true })).toHaveValue(
      "Practice only",
    );
    await button(page, "Übung beenden").click();
    await expect(version(page)).toHaveAttribute("content", second, {
      timeout: 15000,
    });
    await button(page, "Aufgabenpool").click();
    await expect(page.getByText("Practice only", { exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {
    await context.close();
    await site.close();
  }
});
