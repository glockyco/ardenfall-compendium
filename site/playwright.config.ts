import { defineConfig, devices } from "@playwright/test";

// `serve.ts` serves the build, so addresses, headers and the 404 page answer as on Cloudflare.
const port = Number(process.env.SITE_TEST_PORT ?? 8798);
const fullPort = port + 1;
export const fullUrl = `http://127.0.0.1:${fullPort}`;
/** Where `bun run build:test` puts the full compendium from invented documents. */
export const fullBuild = ".svelte-kit/test-full";
/** The same documents as if the full game were public. */
export const releasedBuild = ".svelte-kit/test-released";

/**
 * GitHub's computers have two processors and no graphics card. There the processor draws every map, so opening a page
 * with one takes 2 to 5 seconds alone and more beside the second worker. With a graphics card and a processor six times
 * slower than normal it takes 1.5 to 3.5 seconds. Runs outside of GitHub keep the short limits, so a page that really
 * gets slower fails there.
 */
const drawsInSoftware = Boolean(process.env.CI);

/**
 * Without a window, Chromium lets the processor draw every map, even on a Mac with a graphics card. This makes it use
 * the card, and the tests of the maps take a fraction of the time.
 */
export const chromiumArgs = process.platform === "darwin" ? ["--use-angle=metal"] : [];
const launchOptions = { args: chromiumArgs };

/** Text of other systems is a little wider than here. GitHub's Linux found a row that only just fitted on a Mac. */
export const WIDER = "* { letter-spacing: 0.013em !important; }";

export default defineConfig({
  testDir: "tests",
  // `bun test` at the root doesn't pick these names up.
  testMatch: "**/*.e2e.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Each worker is a browser of its own, and other work may need the memory.
  workers: Number(process.env.SITE_TEST_WORKERS ?? 3),
  reporter: "list",
  timeout: drawsInSoftware ? 90_000 : 30_000,
  // Other programs can keep the graphics card busy while a map starts.
  expect: { timeout: drawsInSoftware ? 30_000 : 10_000 },
  use: { baseURL: `http://127.0.0.1:${port}`, trace: "retain-on-failure" },
  // Chromium runs everything. The others run the tests that `everywhere` of support.ts marks.
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], launchOptions },
      testIgnore: "**/phone.e2e.ts",
    },
    {
      name: "firefox",
      // Firefox's check of the graphics card sometimes gives up on GitHub's computers, which have none.
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: drawsInSoftware ? { firefoxUserPrefs: { "webgl.force-enabled": true } } : {},
      },
      grep: /@everywhere/,
    },
    { name: "webkit", use: devices["Desktop Safari"], grep: /@everywhere/ },
    {
      name: "phone",
      use: { ...devices["Pixel 7"], launchOptions },
      testMatch: "**/phone.e2e.ts",
    },
  ],
  webServer: [
    {
      command: `node scripts/serve.ts --port ${port}`,
      url: `http://127.0.0.1:${port}`,
      reuseExistingServer: false,
    },
    {
      command: `node scripts/serve.ts --port ${fullPort} --assets ${fullBuild}`,
      url: fullUrl,
      reuseExistingServer: false,
    },
  ],
});
