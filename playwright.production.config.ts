import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL: "http://localhost:3100", trace: "on-first-retry" },
  webServer: {
    command: "npm run start:production-smoke",
    url: "http://localhost:3100/api/health",
    reuseExistingServer: false,
    timeout: 120_000
  },
  projects: [{ name: "chromium-production", use: { ...devices["Desktop Chrome"] } }]
});
