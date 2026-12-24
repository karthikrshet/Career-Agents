import { defineConfig, devices } from "@playwright/test";

const port = 3100;
const baseURL = `http://localhost:${port}`;

/** Runs against `next build` output. DATABASE_URL turns on the account tests. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "retain-on-failure", ...(process.env.CHROME_PATH ? { launchOptions: { executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] } } : {}) },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"] } }, { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: "pages.spec.ts" }],
  webServer: {
    command: `npx next start -p ${port}`,
    url: `${baseURL}/api/system/health`,
    reuseExistingServer: false,
    env: { NODE_OPTIONS: "--import ./tests/e2e/upstreams.mjs", DATABASE_URL: process.env.DATABASE_URL ?? "", NEXTAUTH_SECRET: "a-secret-only-for-the-tests-0123456789", NEXTAUTH_URL: baseURL, TRUST_PROXY: "true", GITHUB_TOKEN: "" },
  },
});
