import { defineConfig, devices } from '@playwright/test';
import { Timeouts } from './config/timeouts';
import { browserStackWsEndpoint } from './config/browserstack';

const isCI = Boolean(process.env.CI);
const env = (process.env.TEST_ENV ?? 'qa').toLowerCase();
// BrowserStack projects are only registered when asked for, so a plain `npx playwright test` stays local
const onBrowserStack = process.env.RUN_ON_BROWSERSTACK === 'true';

const uiIgnore = /tests[\\/]api[\\/]/;

export default defineConfig({
  testDir: './tests',
  globalSetup: './global-setup.ts',
  timeout: Timeouts.test,
  expect: { timeout: Timeouts.expect },
  fullyParallel: true,
  forbidOnly: isCI,
  // retries only in CI; a test that passes on retry is reported as "flaky", not hidden
  retries: isCI ? 2 : 0,
  workers: isCI ? Number(process.env.PW_WORKERS ?? 4) : undefined,
  // quarantined tests run in a separate non-blocking job
  grepInvert: process.env.INCLUDE_QUARANTINE === 'true' ? undefined : /@quarantine/,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['json', { outputFile: 'reports/json/results.json' }],
    ['allure-playwright', { resultsDir: 'allure-results', environmentInfo: { env, node: process.version } }],
    ...(isCI ? ([['github'], ['blob', { outputDir: 'blob-report' }]] as const) : []),
  ],
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: Timeouts.action,
    navigationTimeout: Timeouts.navigation,
    testIdAttribute: 'data-testid',
    locale: 'en-AU',
    timezoneId: 'Australia/Melbourne',
    viewport: { width: 1440, height: 900 },
    ignoreHTTPSErrors: true,
    extraHTTPHeaders: { 'X-Automation': 'playwright' },
  },
  projects: [
    {
      name: 'api',
      testDir: './tests/api',
      use: { trace: 'off', video: 'off', screenshot: 'off' },
    },
    ...(onBrowserStack
      ? [
          {
            name: 'browserstack-chrome',
            testIgnore: uiIgnore,
            use: { connectOptions: { wsEndpoint: browserStackWsEndpoint('chrome-win11') } },
          },
          {
            name: 'browserstack-edge',
            testIgnore: uiIgnore,
            use: { connectOptions: { wsEndpoint: browserStackWsEndpoint('edge-win11') } },
          },
        ]
      : [
          {
            name: 'chromium',
            testIgnore: uiIgnore,
            use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
          },
        ]),
  ],
  outputDir: 'test-results',
});
