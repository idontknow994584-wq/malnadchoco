import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    passWithNoTests: true,
    setupFiles: ["tests/setup.ts"],
    // Integration tests hit a real PGlite-backed DB and, for two files,
    // the dev server over HTTP — never safe to run with shared mutable
    // fixtures in parallel.
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
