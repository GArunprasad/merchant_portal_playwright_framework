import { test, expect } from '../../fixtures';
import { MerchantStatus } from '../../config/constants';

test.describe('Merchant Portal - onboard new merchant', { tag: ['@ui', '@merchant', '@regression'] }, () => {
  test('MP-ONB-001 onboard a new merchant and verify the DynamoDB record', { tag: '@sanity' }, async ({ merchantSearch, onboarding, merchantDetails, dynamo, env, data }) => {
    const merchant = data.merchant();

    await merchantSearch.open();
    await merchantSearch.startOnboarding();
    await onboarding.waitForLoaded();
    const merchantId = await onboarding.onboard(merchant);

    await test.step('UI shows merchant as pending approval', async () => {
      await merchantDetails.openFor(merchantId);
      await merchantDetails.expectStatus(MerchantStatus.PendingApproval);
    });

    await test.step('backend record written to DynamoDB', async () => {
      const record = await dynamo.waitForRecord(env.aws.merchantTable, { merchantId });
      expect(record).toMatchObject({
        merchantId,
        tradingName: merchant.tradingName,
        abn: merchant.abn,
        status: MerchantStatus.PendingApproval,
        contactEmail: merchant.contactEmail,
      });
      expect(record.createdBy).toBe(env.merchantAdmin.username);
    });
  });

  test('MP-ONB-002 mandatory field validation on business details', async ({ onboarding, data }) => {
    await onboarding.open();
    await onboarding.submitBusinessDetails(data.merchant({ tradingName: '', abn: '' }));
    await expect(onboarding.fieldError('Trading name')).toHaveText('Trading name is required');
    await expect(onboarding.fieldError('ABN')).toHaveText('ABN is required');
    await expect(onboarding.stepHeading).toHaveText('Business details');
  });

  test('MP-ONB-003 ABN must be 11 digits', async ({ onboarding, data }) => {
    await onboarding.open();
    await onboarding.submitBusinessDetails(data.merchant({ abn: '12345' }));
    await expect(onboarding.fieldError('ABN')).toHaveText('Enter a valid 11 digit ABN');
  });

  test('MP-ONB-004 duplicate ABN is rejected', async ({ onboarding, activeMerchant, data }) => {
    await onboarding.open();
    await onboarding.submitBusinessDetails(data.merchant({ abn: activeMerchant.abn }));
    await expect(onboarding.fieldError('ABN')).toHaveText(/already registered/);
  });

  test('MP-ONB-005 merchant agreement opens in a new tab', async ({ onboarding, merchantPage }) => {
    await onboarding.open();
    const agreementTab = await onboarding.openAgreementPreview();
    await expect(agreementTab).toHaveURL(/\/documents\/merchant-agreement/);
    await expect(agreementTab.getByRole('heading', { name: 'Merchant Agreement' })).toBeVisible();
    await agreementTab.close();
    // original tab is still usable
    await expect(merchantPage.getByTestId('wizard-step-title')).toHaveText('Business details');
  });
});
