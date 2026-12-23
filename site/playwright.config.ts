import { defineConfig, devices } from "@playwright/test";

// The build is served by Wrangler, so addresses, headers and the 404 page answer as on Cloudflare.
const port = Number(process.env.SITE_TEST_PORT ?? 8798);

export default defineConfig({
  testDir: "tests",
  // `bun test` at the root doesn't pick these names up.
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"], testIgnore: "**/phone.e2e.ts" },
    { name: "firefox", use: devices["Desktop Firefox"], testIgnore: "**/phone.e2e.ts" },
    { name: "webkit", use: devices["Desktop Safari"], testIgnore: "**/phone.e2e.ts" },
    { name: "phone", use: devices["Pixel 7"], testMatch: "**/phone.e2e.ts" },
  ],
  webServer: {
    command: `wrangler dev --local --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
  },
});
