import {
  cp,
  readFile,
  writeFile,
  rm,
  mkdir,
  readdir,
  appendFile,
} from "node:fs/promises";
import { join, resolve } from "node:path";
import { generateSW } from "workbox-build";
import { environments } from "../src/environment.ts";
import { safeWorkerUpdate } from "./safe-worker-update.mjs";

// A single compiled bundle is packaged into environment-specific shells. JS and CSS
// stay byte-for-byte identical; only static identity and routing metadata differ.
export async function packageEnvironment(
  bundle,
  destination,
  name,
  version = "",
) {
  if (name !== "prod" && name !== "test")
    throw new Error("Invalid environment");
  const config = environments[name];
  const versionPattern = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
  if (version && !versionPattern.test(version))
    throw new Error("Invalid version");
  await mkdir(destination, { recursive: false });
  await cp(bundle, destination, { recursive: true, errorOnExist: true });
  const testIcons = join(destination, "test-icons");
  if (name === "test") {
    for (const file of await readdir(testIcons))
      await cp(join(testIcons, file), join(destination, file));
  }
  await rm(testIcons, { recursive: true });
  const index = join(destination, "index.html");
  const html = await readFile(index, "utf8");
  const environmentMeta = '<meta name="task-app-environment" content="prod" />';
  const versionMeta = '<meta name="task-app-version" content="" />';
  if (!html.includes(environmentMeta) || !html.includes(versionMeta))
    throw new Error("Missing environment metadata");
  await writeFile(
    index,
    html
      .replace(
        environmentMeta,
        `<meta name="task-app-environment" content="${name}" />`,
      )
      .replace(
        versionMeta,
        `<meta name="task-app-version" content="${version}" />`,
      )
      .replace(
        "</head>",
        '<link rel="manifest" href="./manifest.webmanifest" />\n</head>',
      ),
  );
  const manifest = {
    id: config.path,
    start_url: config.path,
    scope: config.path,
    name:
      name === "test"
        ? "TEST · Aufgaben und Vorsätze"
        : "Aufgaben und Vorsätze",
    short_name: name === "test" ? "TEST Aufgaben" : "Aufgaben",
    lang: "de",
    display: "standalone",
    background_color: "#f3f6f3",
    theme_color: "#066450",
    icons: [192, 512].map((size) => ({
      src: config.path + "icon-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any maskable",
    })),
  };
  await writeFile(
    join(destination, "manifest.webmanifest"),
    JSON.stringify(manifest),
  );
  const result = await generateSW({
    mode: "production",
    sourcemap: false,
    globDirectory: destination,
    swDest: join(destination, "sw.js"),
    globPatterns: ["**/*.{html,js,css,png,svg,webmanifest}"],
    cacheId: config.cacheId,
    navigateFallback: config.path + "index.html",
    navigateFallbackAllowlist: [
      new RegExp("^" + config.path + "(?:index\\.html)?(?:\\?.*)?$"),
    ],
    skipWaiting: false,
    clientsClaim: false,
    // Root scope is a substring of the nested scope; Workbox's broad cleanup
    // helper can delete another environment's caches. Only prune this cache's
    // own entries via precacheAndRoute activation.
    cleanupOutdatedCaches: false,
  });
  if (result.warnings.length) throw new Error(result.warnings.join("\n"));
  await appendFile(join(destination, "sw.js"), safeWorkerUpdate(config.path));
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === new URL(import.meta.url).pathname
) {
  const [command, name, version, bundle, destination] = process.argv.slice(2);
  if (command === "local") {
    await rm("dist", { recursive: true, force: true });
    await packageEnvironment(
      "bundle",
      "dist",
      "prod",
      process.env.VITE_APP_VERSION || "",
    );
    await packageEnvironment("bundle", "dist/test", "test", "v0.0.0");
  } else if (command === "package" && version && bundle && destination) {
    await packageEnvironment(bundle, destination, name, version);
  } else {
    throw new Error(
      "Usage: package-site.mjs local | package prod|test VERSION BUNDLE DESTINATION",
    );
  }
}
