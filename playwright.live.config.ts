import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.NAAMLINK_PUBLIC_URL;
if (!baseURL) throw new Error("NAAMLINK_PUBLIC_URL is required for the live public smoke test");

export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, trace: "on-first-retry" },
  projects: [{ name: "chromium-production-live", use: { ...devices["Desktop Chrome"] } }]
});
