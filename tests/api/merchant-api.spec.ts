import { test, expect } from '../../fixtures';
import { MerchantStatus } from '../../config/constants';
import { MerchantResponseSchema } from '../../api/schemas/merchant.schema';
import { expectSchema } from '../../utils/schemaValidator';
import { verifyStatus } from '../../utils/apiAssertions';

test.describe('Merchant API', { tag: ['@api', '@regression', '@merchant'] }, () => {
  test('API-MER-001 create merchant returns contract-valid response', { tag: '@sanity' }, async ({ merchantApi, dynamo, env, data }) => {
    const input = data.merchant();
    const res = await merchantApi.createMerchant(input);
    await verifyStatus(res, 201);
    const body = expectSchema(MerchantResponseSchema, await res.json());
    expect(body).toMatchObject({ tradingName: input.tradingName, abn: input.abn, status: MerchantStatus.PendingApproval });

    const record = await dynamo.waitForRecord(env.aws.merchantTable, { merchantId: body.merchantId });
    expect(record.abn).toBe(input.abn);
    await merchantApi.deleteTestMerchant(body.merchantId);
  });

  test('API-MER-002 partial update changes only the sent fields', async ({ merchantApi, activeMerchant }) => {
    const res = await merchantApi.updateMerchant(activeMerchant.merchantId, { contactPhone: '0499999999' });
    await verifyStatus(res, 200);
    const body = expectSchema(MerchantResponseSchema, await res.json());
    expect(body.contact.phone).toBe('0499999999');
    expect(body.contact.name).toBe(activeMerchant.contact.name);
  });

  test('API-MER-003 child inherits capabilities from parent', async ({ merchantApi, parentMerchant, data }) => {
    const res = await merchantApi.createMerchant(data.childMerchant(parentMerchant.merchantId));
    const child = expectSchema(MerchantResponseSchema, await res.json());
    expect(child.parentMerchantId).toBe(parentMerchant.merchantId);
    expect(child.capabilities).toEqual(parentMerchant.capabilities);
    await merchantApi.deleteTestMerchant(child.merchantId);
  });
});
