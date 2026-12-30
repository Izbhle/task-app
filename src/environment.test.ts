import { expect, it } from "vitest";
import { environments, resolveEnvironment } from "./environment";

const origin = "https://izbhle.github.io";
it("preserves production storage identities and requires matching environment, version and exact path", () => {
  expect(
    resolveEnvironment("prod", "v0.4.4", { origin, pathname: "/task-app/" }),
  ).toMatchObject({
    dbName: "izbhle-task-app",
    languageKey: "izbhle-task-app.language",
    backupFormat: "izbhle-task-app",
  });
  expect(
    resolveEnvironment("test", "v0.5.0-rc.1", {
      origin,
      pathname: "/task-app/test/",
    }),
  ).toMatchObject(environments.test);
  for (const [name, version, pathname] of [
    ["prod", "v0.4.4", "/task-app/test/"],
    ["test", "v0.5.0-rc.1", "/task-app/"],
    ["prod", "v0.5.0-rc.1", "/task-app/"],
    ["test", "v0.5.0", "/task-app/test/"],
    ["bad", "v0.4.4", "/task-app/"],
    [null, null, "/task-app/"],
    ["prod", null, "/task-app/"],
    ["prod", "v0.4.4", "/task-app/unknown/"],
  ] as const)
    expect(resolveEnvironment(name, version, { origin, pathname })).toBeNull();
  expect(
    resolveEnvironment("prod", "v0.4.4", {
      origin: "https://other.example",
      pathname: "/task-app/",
    }),
  ).toBeNull();
});
