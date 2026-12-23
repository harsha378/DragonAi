import { defineConfig, devices } from "@playwright/test";
import os from "node:os";
import path from "node:path";

const PORT = 3100;
const MOCK_AI_PORT = 3199;
const BASE_URL = `http://localhost:${PORT}`;

// The suite runs against a real production build with its own brand-new database file
// in the system temp folder, so it never touches prisma/dev.db or a running `npm run dev`,
// and nothing ever has to be reset or deleted.
const RUN_DB = path.join(os.tmpdir(), `dragonai-e2e-${process.env.E2E_RUN_ID ?? (process.env.E2E_RUN_ID = String(Date.now()))}.db`);
const testEnv = {
  DATABASE_URL: `file:${RUN_DB}`,
  APP_URL: BASE_URL,
  NEXT_DIST_DIR: ".next-e2e",
  RAZORPAY_KEY_ID: "",
  RAZORPAY_KEY_SECRET: "",
  RAZORPAY_WEBHOOK_SECRET: "",
  // AI answers go to a local stand-in for the Claude API, so tests never spend real credits.
  ANTHROPIC_API_KEY: "test-key",
  ANTHROPIC_AUTH_TOKEN: "",
  ANTHROPIC_BASE_URL: `http://localhost:${MOCK_AI_PORT}`,
  DEEPGRAM_API_KEY: "",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: BASE_URL,
    // Use the system Google Chrome so no browser download is needed.
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    // No device preset: keep the machine's real user agent so OS detection reflects the test machine.
    { name: "desktop", use: { viewport: { width: 1440, height: 900 }, channel: "chrome" }, testIgnore: /mobile\.spec/ },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: /mobile\.spec/ },
  ],
  webServer: [
    {
      command: `node e2e/mock-anthropic.mjs`,
      url: `http://localhost:${MOCK_AI_PORT}/__health`,
      env: { MOCK_ANTHROPIC_PORT: String(MOCK_AI_PORT) },
      reuseExistingServer: false,
    },
    {
    // db push only creates tables in the new, empty file; no reset flags are needed.
    command: `npx prisma db push --skip-generate && npx next build && npx next start -p ${PORT}`,
    url: BASE_URL,
    env: testEnv,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: "pipe",
    },
  ],
});
