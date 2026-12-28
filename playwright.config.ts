import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

/**
 * Build Spec Section 19.1: E2E coverage of the storefront and admin
 * flows. Reuses the already-running dev server (and its PGlite harness)
 * when present, instead of spinning up a second instance that would
 * fight over the same database socket.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
