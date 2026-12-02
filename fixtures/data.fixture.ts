/**
 * Layer 4: ready-made test data with automatic cleanup.
 * `activeMerchant` creates a merchant through the API (fast, no UI), activates it, hands it to
 * the test and soft-deletes it afterwards - so UI tests for update / hierarchy don't depend on
 * shared data that another test might change.
 */
import { expect } from '@playwright/test';
import { MerchantStatus } from '../config/constants';
import { MerchantResponseSchema, type MerchantResponse } from '../api/schemas/merchant.schema';
import { TestDataFactory } from '../utils/testDataFactory';
import { validateSchema } from '../utils/schemaValidator';
import { pagesTest } from './pages.fixture';

export interface DataFixtures {
  data: typeof TestDataFactory;
  activeMerchant: MerchantResponse;
  parentMerchant: MerchantResponse;
}

export const dataTest = pagesTest.extend<DataFixtures>({
  data: async ({}, use) => use(TestDataFactory),

  activeMerchant: async ({ merchantApi }, use) => {
    const res = await merchantApi.createMerchant(TestDataFactory.merchant());
    expect(res.status(), 'test setup: create merchant').toBe(201);
    const merchant = validateSchema(MerchantResponseSchema, await res.json());
    expect((await merchantApi.setStatus(merchant.merchantId, MerchantStatus.Active)).ok()).toBeTruthy();
    await use({ ...merchant, status: MerchantStatus.Active });
    await merchantApi.deleteTestMerchant(merchant.merchantId);
  },

  parentMerchant: async ({ merchantApi }, use) => {
    const res = await merchantApi.createMerchant(TestDataFactory.merchant({ tradingName: 'Auto Head Office' }));
    expect(res.status(), 'test setup: create parent merchant').toBe(201);
    const parent = validateSchema(MerchantResponseSchema, await res.json());
    await merchantApi.setStatus(parent.merchantId, MerchantStatus.Active);
    await use(parent);
    await merchantApi.deleteTestMerchant(parent.merchantId);
  },
});
