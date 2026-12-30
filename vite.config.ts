import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  base: command === "serve" ? "/task-app/" : "./",
  plugins: [react()],
  build: {
    outDir: "bundle",
    rollupOptions: {
      output: {
        manualChunks: {
          material: ["@mui/material"],
          storage: ["dexie", "zod"],
        },
      },
    },
  },
}));
