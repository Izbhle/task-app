import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4173/task-app/";
export default defineConfig({
  testDir: "./tests",
  workers: 2,
  timeout: 30000,
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    reducedMotion: "reduce",
  },
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    { name: "webkit", use: { browserName: "webkit" } },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
});
