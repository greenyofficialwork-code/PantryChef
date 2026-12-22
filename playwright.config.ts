import { defineConfig, devices } from "@playwright/test";

/** Runs the production build against a local Supabase and a mock OpenAI. See the README. */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: 4,
  use: { baseURL: "http://localhost:3000", actionTimeout: 8_000, trace: "retain-on-failure", timezoneId: "Asia/Manila", serviceWorkers: "block" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, grep: /@desktop/ },
  ],
  webServer: [
    { command: "node tests/e2e/mock-openai.mjs", url: "http://127.0.0.1:4010/requests", reuseExistingServer: true },
    { command: "npm run start", url: "http://localhost:3000/login", reuseExistingServer: true, env: { OPENAI_API_KEY: "mock-key", OPENAI_BASE_URL: "http://127.0.0.1:4010/v1" } },
  ],
});
