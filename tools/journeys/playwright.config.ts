import { availableParallelism, totalmem } from 'node:os';
import path from 'node:path';

import { defineConfig, devices } from '@playwright/test';
import type { Project } from '@playwright/test';
import * as Appearance from '@tools/journeys/appearance';
import * as Journeys from '@tools/journeys/journeys';

type Device = (typeof Journeys.webDevices)[number];

/**
 * The browser settings of each device, at the viewport that `webDevices` names
 * from docs/principles/mobile-first.md. Phone uses WebKit with iPhone
 * settings; tablet and desktop use Chromium.
 */
const settings: Record<Device['name'], NonNullable<Project['use']>> = {
  Phone: devices['iPhone 13'],
  Tablet: {
    userAgent: devices['Galaxy Tab S9'].userAgent,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    defaultBrowserType: 'chromium',
  },
  Desktop: devices['Desktop Chrome'],
};

const use = (device: Device) => ({
  ...settings[device.name],
  viewport: { ...device.viewport },
  screen: { ...device.viewport },
});

/**
 * The Playwright config for web journeys. Run a journey through
 * `mise exec -- bun run journey <id>`, which sets the base URL, the time
 * budget and the quality budgets. Each journey runs on each device in
 * `webDevices`, with one worker. A journey runs once on each device, with no
 * retry, so a failed run fails the check. Fix a journey that fails at random.
 * The nightly flake hunt counts its failed runs: it passes
 * `--repeat-each` on the command line, and names a JSON report in
 * `JOURNEY_REPORT`. See docs/contributing/end-to-end-testing.md#devices.
 */
function workerCount(): number {
  const configured = Number(process.env['JOURNEY_WORKERS']);
  if (Number.isInteger(configured) && configured >= 1) {
    return configured;
  }
  const totalGiB = totalmem() / 1024 ** 3;
  if (availableParallelism() < 4 || totalGiB < 12) {
    return 1;
  }
  return totalGiB < 20 ? Math.min(2, Journeys.webDevices.length) : Journeys.webDevices.length;
}

const baseURL = process.env['JOURNEY_BASE_URL'];
/** The appearance modes that `snap` captures, from the product's theme or `screens.modes`. */
const schemes = Appearance.appearanceModes(path.resolve(import.meta.dirname, '../..'));
const localDevTls =
  !!baseURL &&
  URL.canParse(baseURL) &&
  new URL(baseURL).protocol === 'https:' &&
  new URL(baseURL).hostname.endsWith('.localhost');

export default defineConfig({
  testDir: path.resolve(import.meta.dirname, '../../features'),
  testMatch: ['*/journeys/*.journey.ts'],
  outputDir: path.resolve(import.meta.dirname, '../../test-results/journeys'),
  fullyParallel: false,
  workers: workerCount(),
  retries: 0,
  forbidOnly: true,
  // `snap` in @repo/journeys/testing/visual compares with these baselines in
  // CI. A missing baseline fails, so `visual pull` adds it from the CI shots.
  snapshotPathTemplate: '{testDir}/{testFileDir}/__screenshots__/{arg}{ext}',
  updateSnapshots: 'none',
  reporter: process.env['JOURNEY_REPORT']
    ? [['list'], ['json', { outputFile: process.env['JOURNEY_REPORT'] }]]
    : 'list',
  timeout: Number(process.env['JOURNEY_BUDGET_MS'] ?? 60_000),
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    // Local dev uses a generated CA. This isolated browser context does not
    // need system trust, and deployed journey URLs still require a valid certificate.
    ignoreHTTPSErrors: localDevTls,
    trace: 'retain-on-failure',
    // The same text and dates on every machine, for the screenshots.
    locale: 'en-US',
    timezoneId: 'UTC',
  },
  projects: Journeys.webDevices.map((device) => ({
    name: device.name,
    use: use(device),
    metadata: { width: device.width, schemes },
  })),
});
