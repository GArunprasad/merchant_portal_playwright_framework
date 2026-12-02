import { test, expect } from '../../fixtures';
import { MerchantStatus } from '../../config/constants';
import updatePayload from '../../test-data/merchants.json';

test.describe('Merchant Portal - update existing merchant', { tag: ['@ui', '@merchant', '@regression'] }, () => {
  test('MP-UPD-001 update contact details and category', { tag: '@sanity' }, async ({ activeMerchant, merchantDetails, dynamo, env }) => {
    const changes = { ...updatePayload.updatePayload, category: 'ELECTRONICS' as const };

    await merchantDetails.openFor(activeMerchant.merchantId);
    await merchantDetails.update(changes);

    await expect(merchantDetails.field('Contact name')).toHaveValue(changes.contactName);
    await expect(merchantDetails.field('Contact phone')).toHaveValue(changes.contactPhone);

    const record = await dynamo.waitForRecord(
      env.aws.merchantTable,
      { merchantId: activeMerchant.merchantId },
      (r) => r.contactName === changes.contactName,
    );
    expect(record).toMatchObject({ contactPhone: changes.contactPhone, category: 'ELECTRONICS' });
    expect(new Date(String(record.updatedAt)).getTime()).toBeGreaterThan(new Date(activeMerchant.updatedAt).getTime());
  });

  test('MP-UPD-002 discarding edits keeps original values', async ({ activeMerchant, merchantDetails }) => {
    await merchantDetails.openFor(activeMerchant.merchantId);
    await merchantDetails.editAndDiscard({ contactName: 'Should Not Save' });
    await expect(merchantDetails.field('Contact name')).toHaveValue(activeMerchant.contact.name);
  });

  test('MP-UPD-003 suspend merchant via native confirm dialog', async ({ activeMerchant, merchantDetails, merchantApi }) => {
    await merchantDetails.openFor(activeMerchant.merchantId);
    await merchantDetails.suspend('Automation - compliance check');
    await merchantDetails.expectStatus(MerchantStatus.Suspended);

    const api = (await (await merchantApi.getMerchant(activeMerchant.merchantId)).json()) as { status: string };
    expect(api).toMatchObject({ status: MerchantStatus.Suspended });
  });
});
