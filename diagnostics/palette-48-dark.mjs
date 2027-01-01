import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const candidate = "80c246c7605b2a0937f08bd95d2df804e65658d0";
const version = "v0.8.5";
const base = "https://izbhle.github.io/task-app/";
const testUrl = base + "test/";
const receiptUrl = base + "deployment.json";
const expectedReceipt = "0e5a19cfd33b4307972b83aa7fb0fd18f0c067badd3edc884680fbeb77afaafb";
const output = "palette-evidence";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const proof = { candidate, version, testUrl, diagnosticHead: process.env.GITHUB_SHA,
  runId: process.env.GITHUB_RUN_ID, runAttempt: process.env.GITHUB_RUN_ATTEMPT,
  ref: process.env.GITHUB_REF, captures: [] };

assert.equal(process.env.GITHUB_REPOSITORY, "Izbhle/task-app");
assert.equal(proof.ref, "refs/heads/diagnostic/48-v085-dark");
assert.equal(proof.runAttempt, "1");
assert.match(proof.diagnosticHead, /^[a-f0-9]{40}$/);
assert.match(proof.runId, /^\d+$/);

async function bytes(url) {
  const response = await fetch(url, { cache: "no-store", redirect: "error",
    signal: AbortSignal.timeout(30000), headers: { "cache-control": "no-cache" } });
  assert.equal(response.status, 200);
  return Buffer.from(await response.arrayBuffer());
}
async function live() {
  const body = await bytes(receiptUrl);
  const digest = hash(body);
  assert.equal(digest, expectedReceipt, "Exact live receipt changed");
  const receipt = JSON.parse(body);
  assert.equal(receipt.prod.tag, "v0.8.3");
  assert.equal(receipt.test.tag, version);
  assert.equal(receipt.test.sha, candidate);
  assert.deepEqual(receipt.test.includedPrs, [50, 51]);
  const files = Object.entries(receipt.test.files);
  assert.ok(files.length > 0 && files.length <= 30);
  for (const [path, expected] of files) {
    assert.match(path, /^[a-zA-Z0-9_.\/-]+$/);
    assert.ok(path.split("/").every((part) => part && part !== "." && part !== ".."));
    assert.match(expected, /^[a-f0-9]{64}$/);
    assert.equal(hash(await bytes(testUrl + path)), expected, "Live TEST asset mismatch");
  }
  return { receiptSha256: digest, testFileCount: files.length };
}

proof.before = await live();
await mkdir(output);
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1,
    colorScheme: "dark", reducedMotion: "reduce",
    locale: "de-DE", timezoneId: "Europe/Berlin",
    serviceWorkers: "allow",
  });
  // Fresh disposable context, actual TEST resources only; no account or PROD writes.
  // The actual production-mode app requires its scoped worker. Blocking it
  // triggers its offline-registration error modal (see src/worker.ts).
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.origin === new URL(testUrl).origin &&
      url.pathname.startsWith(new URL(testUrl).pathname)
      ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.setFixedTime(new Date("2027-01-30T12:15:00+01:00"));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const title = () => page.getByLabel("Titel", { exact: true });
  const tile = (name) => page.locator(".tile").filter({ hasText: name });
  const toast = (name) => page.getByRole("group", { name, exact: true });
  const scopedWorker = async () => {
    // Registration may be installing/activating again between observations.
    // Wait for one exact active TEST worker; never allow a foreign scope/script.
    await page.waitForFunction(async (url) => {
      const registrations = await navigator.serviceWorker.getRegistrations();
      if (registrations.some((registration) =>
        registration.scope !== url ||
        [registration.installing, registration.waiting, registration.active]
          .some((worker) => worker && worker.scriptURL !== url + "sw.js"),
      )) throw new Error("Unexpected worker scope or script");
      return registrations.length === 1 &&
        registrations[0].active?.scriptURL === url + "sw.js" &&
        registrations[0].active?.state === "activated";
    }, testUrl, { timeout: 30000, polling: 100 });
  };
  const identity = async () => {
    assert.equal(page.url(), testUrl);
    await scopedWorker();
    await expect(page.locator('meta[name="task-app-environment"]')).toHaveAttribute("content", "test");
    await expect(page.locator('meta[name="task-app-version"]')).toHaveAttribute("content", version);
    await expect(page.locator("header")).toContainText("TEST");
    assert.equal(await page.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches), true);
    await expect(page.locator("body")).toHaveCSS("background-color", "rgb(27, 30, 28)");
  };
  const capture = async (name, visible) => {
    await identity();
    if (visible) await expect(visible).toBeVisible();
    const path = output + "/" + name + ".png";
    await page.screenshot({ path, animations: "disabled" });
    proof.captures.push({ file: name + ".png", sha256: hash(await readFile(path)) });
  };
  await page.goto(testUrl, { waitUntil: "domcontentloaded" });
  // Actual live SW registration must succeed before the first interaction.
  await scopedWorker();
  const skip = button("Einführung überspringen");
  const board = page.getByRole("heading", { name: "Aktuell", level: 1 });
  await expect(skip.or(board).first()).toBeVisible();
  if (await skip.isVisible()) await skip.click();
  await expect(board).toBeVisible();
  await identity();
  await button("Einstellungen").click();
  await expect(page.getByText("App-Version " + version, { exact: true })).toBeVisible();
  await button("Zurück zum Board").click();
  await expect(page.locator(".tile")).toHaveCount(0);
  await expect(page.locator(".slip.front")).toBeVisible();
  await capture("01-empty");

  await button("Aufgabenpool").click();
  await button("Neue Aufgabe").click();
  await title().fill("Beispiel · Einkauf");
  await button("Zum Aufgabenpool hinzufügen").click();
  const added = toast("Aufgabe zum Aufgabenpool hinzugefügt");
  await expect(added).toBeVisible();
  await capture("02-toast", added);
  await expect(added).toBeHidden();

  await button("Neue Aufgabe").click();
  await title().fill("Beispiel · Abgabe");
  await button("Weitere Optionen").click();
  const deadline = page.getByLabel("Frist", { exact: true });
  await deadline.fill("2027-01-30");
  await deadline.blur();
  await expect(deadline).toHaveValue("2027-01-30");
  await page.getByText("Wichtig · Vorrang ab 48 Stunden vorher", { exact: true }).click();
  await expect(page.getByRole("switch", { name: "Wichtig · Vorrang ab 48 Stunden vorher" })).toBeChecked();
  await button("Zum Aufgabenpool hinzufügen").click();
  await expect(added).toBeHidden();
  await expect(tile("Beispiel · Einkauf")).toBeVisible();
  await expect(tile("Beispiel · Abgabe").getByText(/Letzter Tag/)).toBeVisible();
  await capture("03-task-pool");

  await tile("Beispiel · Einkauf").getByText("Beispiel · Einkauf", { exact: true }).click();
  await button("Nach „Aktuell“ verschieben").click();
  await button("Vorsätze").click();
  await button("Neuer Vorsatz").click();
  await title().fill("Beispiel · Training");
  await page.getByLabel("Standardziel (Anzahl)").selectOption("2");
  await button("Speichern").click();
  await expect(toast("Vorsatz gespeichert")).toBeHidden();
  await button("Aktuell").click();
  await expect(tile("Beispiel · Einkauf")).toBeVisible();
  await expect(tile("Beispiel · Training")).toBeVisible();
  await expect(page.getByText("0 von 2 Einheiten", { exact: true })).toBeVisible();
  await capture("04-now-goal");
  await tile("Beispiel · Training").getByText("Beispiel · Training", { exact: true }).click();
  await button("Wochenziel ändern").click();
  await expect(page.getByRole("combobox", { name: "Ziel für diesen Zeitraum (Anzahl)" })).toHaveValue("2");
  await expect(page.getByRole("textbox", { name: "Wochenziel", exact: true })).toBeVisible();
  await capture("05-form");
  await button("Abbrechen").click();
  await button("Einstellungen").click();
  await expect(page.getByText("App-Version " + version, { exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Sprache" })).toBeVisible();
  await capture("06-settings");
  await expect(page.getByText("Offline verfügbar", { exact: true })).toBeVisible();
  proof.worker = { scope: testUrl, script: testUrl + "sw.js", state: "activated" };
  proof.chromium = browser.version();
  proof.viewport = "390x844";
  proof.prefersColorScheme = "dark";
  await context.close();
} finally {
  await browser.close();
}
proof.after = await live();
assert.deepEqual(proof.after, proof.before);
await writeFile(output + "/proof.json", JSON.stringify(proof, null, 2) + "\n");
console.log("Verified synthetic dark screenshots for exact live TEST candidate.");
