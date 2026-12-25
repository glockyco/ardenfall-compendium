import { defineConfig, devices } from "@playwright/test";

// The build is served by Wrangler, so addresses, headers and the 404 page answer as on Cloudflare.
const port = Number(process.env.SITE_TEST_PORT ?? 8798);
const fullPort = port + 1;
export const fullUrl = `http://127.0.0.1:${fullPort}`;
/** Where the tests build the full compendium from invented documents. */
export const fullBuild = ".svelte-kit/test-full";

export default defineConfig({
  testDir: "tests",
  // `bun test` at the root doesn't pick these names up.
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Each worker is a browser of its own. A push runs these tests too, and other work may need the memory.
  ...(process.env.SITE_TEST_WORKERS ? { workers: Number(process.env.SITE_TEST_WORKERS) } : {}),
  reporter: "list",
  // Other programs can keep the graphics card busy while a map starts.
  expect: { timeout: 10_000 },
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  // Chromium runs everything. The others run the tests that `everywhere` of support.ts marks.
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"], testIgnore: "**/phone.e2e.ts" },
    {
      name: "firefox",
      use: devices["Desktop Firefox"],
      grep: /@everywhere/,
      // Firefox has no WebGL on GitHub's runners, which have no display. There it shows what a reader without
      // WebGL sees. The hook before a push tests its maps on a computer with a display.
      ...(process.env.GITHUB_ACTIONS ? { grepInvert: /@webgl/ } : {}),
    },
    { name: "webkit", use: devices["Desktop Safari"], grep: /@everywhere/ },
    {
      name: "phone",
      use: devices["Pixel 7"],
      testMatch: "**/phone.e2e.ts",
      ...(process.env.GITHUB_ACTIONS ? { grepInvert: /@graphics-card/ } : {}),
    },
  ],
  webServer: [
    {
      command: `wrangler dev --local --port ${port}`,
      url: `http://127.0.0.1:${port}`,
      reuseExistingServer: false,
    },
    {
      command: `bun scripts/build-full.ts tests/full/documents tests/full/images ${fullBuild} && wrangler dev --local --port ${fullPort} --assets ${fullBuild}`,
      url: fullUrl,
      reuseExistingServer: false,
    },
  ],
});
