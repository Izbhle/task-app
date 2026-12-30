import { test, expect } from "@playwright/test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

// Model the exact old and new navigation predicates in a disposable origin.
// The separately verified actual v0.4.4 artifact reproduction is recorded in ADR 0011.
test("old root navigation worker intercepts the first candidate until routing migration activates", async ({
  page,
  context,
}) => {
  let patched = false;
  const server = createServer((req, res) => {
    const path = new URL(req.url!, "http://127.0.0.1").pathname;
    res.setHeader("Cache-Control", "no-store");
    if (path === "/task-app/sw.js") {
      const allow = patched
        ? String.raw`/^\/task-app\/(?:index\.html)?(?:\?.*)?$/`
        : String.raw`/^\/task-app\//`;
      res.setHeader("Content-Type", "text/javascript");
      res.end(
        `self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.mode==="navigate"&&${allow}.test(u.pathname+u.search))e.respondWith(new Response("<h1>Legacy production shell</h1>",{headers:{"Content-Type":"text/html"}}))})`,
      );
    } else {
      res.setHeader("Content-Type", "text/html");
      res.end(
        path === "/task-app/test/"
          ? "<h1>TEST candidate</h1>"
          : "<h1>Network production shell</h1>",
      );
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const root =
    "http://127.0.0.1:" + (server.address() as AddressInfo).port + "/task-app/";
  try {
    await page.goto(root);
    await page.evaluate(async () => {
      await navigator.serviceWorker.register("/task-app/sw.js");
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Legacy production shell" }),
    ).toBeVisible();
    const wrong = await context.newPage();
    await wrong.goto(root + "test/");
    await expect(
      wrong.getByRole("heading", { name: "Legacy production shell" }),
    ).toBeVisible();
    await expect(
      wrong.getByRole("heading", { name: "TEST candidate" }),
    ).toHaveCount(0);
    await wrong.close();
    patched = true;
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration(
        "/task-app/",
      ))!.update();
    });
    await expect
      .poll(() =>
        page.evaluate(async () =>
          Boolean(
            (await navigator.serviceWorker.getRegistration("/task-app/"))
              ?.waiting,
          ),
        ),
      )
      .toBe(true);
    await page.close();
    // Activation may be asynchronous after the last controlled window closes.
    // Close each attempted navigation so a stale controller cannot keep itself alive.
    await expect
      .poll(async () => {
        const candidate = await context.newPage();
        try {
          await candidate.goto(root + "test/");
          return await candidate.locator("h1").textContent();
        } finally {
          await candidate.close();
        }
      })
      .toBe("TEST candidate");
  } finally {
    await context.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
