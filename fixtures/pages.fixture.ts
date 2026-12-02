/**
 * Layer 3: authenticated portal sessions + page objects.
 * The two portals are different origins with different users, so each gets its own
 * BrowserContext loaded from the storageState saved in global-setup. Tests that use both
 * portals (E2E) get two isolated sessions in the same test.
 */
import type { BrowserContext, Page } from '@playwright/test';
import { StorageState } from '../config/constants';
import { MerchantLoginPage } from '../pages/merchant/MerchantLoginPage';
import { MerchantSearchPage } from '../pages/merchant/MerchantSearchPage';
import { MerchantOnboardingPage } from '../pages/merchant/MerchantOnboardingPage';
import { MerchantDetailsPage } from '../pages/merchant/MerchantDetailsPage';
import { MerchantHierarchyPage } from '../pages/merchant/MerchantHierarchyPage';
import { StaffLoginPage } from '../pages/staff/StaffLoginPage';
import { OrderCreatePage } from '../pages/staff/OrderCreatePage';
import { PaymentPage } from '../pages/staff/PaymentPage';
import { OtpPage } from '../pages/staff/OtpPage';
import { OrderConfirmationPage } from '../pages/staff/OrderConfirmationPage';
import { backendTest } from './backend.fixture';

export interface PageFixtures {
  merchantContext: BrowserContext;
  staffContext: BrowserContext;
  merchantPage: Page;
  staffPage: Page;
  // Merchant Portal page objects
  merchantLogin: MerchantLoginPage;
  merchantSearch: MerchantSearchPage;
  onboarding: MerchantOnboardingPage;
  merchantDetails: MerchantDetailsPage;
  hierarchy: MerchantHierarchyPage;
  // Staff Portal page objects
  staffLogin: StaffLoginPage;
  orderCreate: OrderCreatePage;
  paymentPage: PaymentPage;
  otpPage: OtpPage;
  confirmation: OrderConfirmationPage;
}

export const pagesTest = backendTest.extend<PageFixtures>({
  merchantContext: async ({ browser, contextOptions }, use) => {
    const ctx = await browser.newContext({ ...contextOptions, storageState: StorageState.merchantAdmin });
    await use(ctx);
    await ctx.close();
  },
  staffContext: async ({ browser, contextOptions }, use) => {
    const ctx = await browser.newContext({ ...contextOptions, storageState: StorageState.staffUser });
    await use(ctx);
    await ctx.close();
  },
  merchantPage: async ({ merchantContext }, use) => use(await merchantContext.newPage()),
  staffPage: async ({ staffContext }, use) => use(await staffContext.newPage()),

  // login pages use the default (unauthenticated) `page` fixture
  merchantLogin: async ({ page }, use) => use(new MerchantLoginPage(page)),
  staffLogin: async ({ page }, use) => use(new StaffLoginPage(page)),

  merchantSearch: async ({ merchantPage }, use) => use(new MerchantSearchPage(merchantPage)),
  onboarding: async ({ merchantPage }, use) => use(new MerchantOnboardingPage(merchantPage)),
  merchantDetails: async ({ merchantPage }, use) => use(new MerchantDetailsPage(merchantPage)),
  hierarchy: async ({ merchantPage }, use) => use(new MerchantHierarchyPage(merchantPage)),

  orderCreate: async ({ staffPage }, use) => use(new OrderCreatePage(staffPage)),
  paymentPage: async ({ staffPage }, use) => use(new PaymentPage(staffPage)),
  otpPage: async ({ staffPage }, use) => use(new OtpPage(staffPage)),
  confirmation: async ({ staffPage }, use) => use(new OrderConfirmationPage(staffPage)),
});
