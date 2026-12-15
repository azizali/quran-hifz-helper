import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Kept apart from vite.config.ts so tests run without the PWA plugin.
export default defineConfig({
  plugins: [react()],
  test: {
    // Hooks and anything touching localStorage need a DOM.
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test/setup.ts"],
    restoreMocks: true,
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.*", "src/test/**"],
      reporter: ["text-summary", "text"],
    },
  },
});
