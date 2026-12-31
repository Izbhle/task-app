export const environments = {
  prod: {
    path: "/task-app/",
    dbName: "izbhle-task-app",
    languageKey: "izbhle-task-app.language",
    whatsNewKey: "izbhle-task-app.whats-new",
    backupFormat: "izbhle-task-app",
    cacheId: "izbhle-task-app",
  },
  test: {
    path: "/task-app/test/",
    dbName: "izbhle-task-app-test",
    languageKey: "izbhle-task-app-test.language",
    whatsNewKey: "izbhle-task-app-test.whats-new",
    backupFormat: "izbhle-task-app-test",
    cacheId: "izbhle-task-app-test",
  },
} as const;

export type EnvironmentName = keyof typeof environments;
export type BackupFormat =
  (typeof environments)[EnvironmentName]["backupFormat"];
export type Environment = (typeof environments)[EnvironmentName] & {
  name: EnvironmentName;
  version: string | null;
};

export function resolveEnvironment(
  name: string | null,
  version: string | null,
  location: Pick<Location, "origin" | "pathname">,
): Environment | null {
  if (name !== "prod" && name !== "test") return null;
  const config = environments[name];
  let origin: URL;
  try {
    origin = new URL(location.origin);
  } catch {
    return null;
  }
  const local =
    (origin.hostname === "localhost" || origin.hostname === "127.0.0.1") &&
    (origin.protocol === "http:" || origin.protocol === "https:");
  if (!local && origin.origin !== "https://izbhle.github.io") return null;
  if (
    location.pathname !== config.path &&
    location.pathname !== config.path + "index.html"
  )
    return null;
  if (
    (!local || version) &&
    !/^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/.test(version ?? "")
  )
    return null;
  return { ...config, name, version: version || null };
}
