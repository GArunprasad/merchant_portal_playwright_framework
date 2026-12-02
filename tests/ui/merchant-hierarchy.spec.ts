import { test, expect } from '../../fixtures';
import { MerchantResponseSchema } from '../../api/schemas/merchant.schema';
import { validateSchema } from '../../utils/schemaValidator';

test.describe('Merchant Portal - parent / child merchants', { tag: ['@ui', '@merchant', '@regression'] }, () => {
  test('MP-HIE-001 onboard a child store under an existing parent', { tag: '@sanity' }, async ({ parentMerchant, merchantSearch, onboarding, hierarchy, dynamo, env, data }) => {
    const child = data.childMerchant(parentMerchant.merchantId);

    await merchantSearch.open();
    await merchantSearch.startOnboarding();
    const childId = await onboarding.onboard(child);

    await hierarchy.openFor(parentMerchant.merchantId);
    await hierarchy.expectChild(childId);
    await hierarchy.expectInheritedSettlement(childId);

    const record = await dynamo.waitForRecord(env.aws.merchantTable, { merchantId: childId });
    expect(record.parentMerchantId).toBe(parentMerchant.merchantId);
  });

  test('MP-HIE-002 link an existing merchant as a store of a parent', async ({ parentMerchant, activeMerchant, hierarchy, merchantApi }) => {
    await hierarchy.openFor(parentMerchant.merchantId);
    await hierarchy.linkExistingChild(activeMerchant.merchantId);
    await hierarchy.expectChild(activeMerchant.merchantId);

    const res = await merchantApi.getChildren(parentMerchant.merchantId);
    const children = ((await res.json()) as unknown[]).map((c) => validateSchema(MerchantResponseSchema, c).merchantId);
    expect(children).toContain(activeMerchant.merchantId);
  });

  test('MP-HIE-003 child page shows its parent', async ({ parentMerchant, activeMerchant, hierarchy, merchantApi }) => {
    await merchantApi.linkChild(parentMerchant.merchantId, activeMerchant.merchantId);
    await hierarchy.openFor(activeMerchant.merchantId);
    await hierarchy.expectParent(parentMerchant.merchantId);
  });

  test('MP-HIE-004 a merchant cannot be linked to itself', async ({ parentMerchant, merchantApi }) => {
    const res = await merchantApi.linkChild(parentMerchant.merchantId, parentMerchant.merchantId);
    expect(res.status()).toBe(422);
    expect(await res.json()).toMatchObject({ errorCode: 'INVALID_HIERARCHY' });
  });

  test('MP-HIE-005 unlink a store from its parent', async ({ parentMerchant, activeMerchant, hierarchy, merchantApi }) => {
    await merchantApi.linkChild(parentMerchant.merchantId, activeMerchant.merchantId);
    await hierarchy.openFor(parentMerchant.merchantId);
    await hierarchy.unlinkChild(activeMerchant.merchantId);
    await hierarchy.children.expectRowCount(0);
  });
});
