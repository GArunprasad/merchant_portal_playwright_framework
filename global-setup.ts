/**
 * Global setup: log in once per portal and save storageState, so tests start already
 * authenticated. Also checks we are pointed at a non-prod environment.
 */
import { chromium, type FullConfig } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { getEnv, assertNonProd } from './config/environments';
import { StorageState } from './config/constants';
import { MerchantLoginPage } from './pages/merchant/MerchantLoginPage';
import { StaffLoginPage } from './pages/staff/StaffLoginPage';
import { createLogger } from './utils/logger';

const log = createLogger('global-setup');

async function saveSession(
  file: string,
  login: (page: import('@playwright/test').Page) => Promise<void>,
  headless: boolean,
): Promise<void> {
  const browser = await chromium.launch({ headless });
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await login(page);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await context.storageState({ path: file });
    log.info(`Saved session -> ${file}`);
  } finally {
    await browser.close();
  }
}

export default async function globalSetup(_config: FullConfig): Promise<void> {
  const env = getEnv();
  assertNonProd(env);
  log.info(`Environment: ${env.name.toUpperCase()} | Merchant: ${env.merchantPortalUrl} | Staff: ${env.staffPortalUrl}`);

  if (process.env.SKIP_UI_AUTH === 'true') {
    log.info('SKIP_UI_AUTH=true (API-only run) - skipping portal logins');
    return;
  }
  const headless = process.env.HEADED !== 'true';

  await saveSession(StorageState.merchantAdmin, async (page) => {
    const login = new MerchantLoginPage(page);
    await login.open();
    await login.login(env.merchantAdmin);
  }, headless);

  await saveSession(StorageState.staffUser, async (page) => {
    const login = new StaffLoginPage(page);
    await login.open();
    await login.login(env.staffUser);
  }, headless);
}
