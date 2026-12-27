import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

const base = "/task-app/";
export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeManifestIcons: false,
      manifest: {
        id: base,
        start_url: base,
        scope: base,
        name: "Aufgaben und Vorsätze",
        short_name: "Aufgaben",
        lang: "de",
        display: "standalone",
        background_color: "#f3f6f3",
        theme_color: "#066450",
        icons: [192, 512].map((size) => ({
          src: base + "icon-" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
          purpose: "any maskable",
        })),
      },
      workbox: {
        cacheId: "izbhle-task-app",
        navigateFallback: base + "index.html",
        navigateFallbackAllowlist: [/^\/task-app\//],
        globPatterns: ["**/*.{html,js,css,png,svg,webmanifest}"],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          material: ["@mui/material"],
          storage: ["dexie", "zod"],
        },
      },
    },
  },
});
