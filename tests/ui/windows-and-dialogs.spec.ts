/**
 * Reference examples of handling multiple tabs/windows, popups and dialogs in Playwright,
 * using real screens from the portals.
 */
import { test, expect } from '../../fixtures';

test.describe('Windows, tabs and dialogs', { tag: ['@ui', '@regression'] }, () => {
  test('WIN-001 switch between tabs using context pages', async ({ onboarding, merchantContext, merchantPage }) => {
    await onboarding.open();
    const agreement = await onboarding.openAgreementPreview();

    expect(merchantContext.pages()).toHaveLength(2);
    await agreement.bringToFront();
    await expect(agreement.getByRole('heading', { name: 'Merchant Agreement' })).toBeVisible();

    await merchantPage.bringToFront();
    await expect(onboarding.stepHeading).toBeVisible();
    await agreement.close();
    expect(merchantContext.pages()).toHaveLength(1);
  });

  test('WIN-002 popup window from window.open', async ({ orderCreate, paymentPage, env, data }) => {
    await orderCreate.open();
    await orderCreate.createOrder(data.order(env.merchants.standard));
    const popup = await paymentPage.openPrintableQuote();
    await expect(popup).toHaveTitle(/Quote/);
    await popup.close();
  });

  test('WIN-003 native alert / confirm / prompt dialogs', async ({ activeMerchant, merchantDetails, merchantPage }) => {
    await merchantDetails.openFor(activeMerchant.merchantId);
    const messages: string[] = [];
    merchantPage.on('dialog', async (dialog) => {
      messages.push(`${dialog.type()}: ${dialog.message()}`);
      await dialog.accept();
    });
    await merchantDetails.suspend('Automation - dialog example');
    expect(messages).toContainEqual(expect.stringContaining('confirm: Suspend merchant'));
  });

  test('WIN-004 in-app modal is a normal locator, not a dialog event', async ({ activeMerchant, merchantDetails }) => {
    await merchantDetails.openFor(activeMerchant.merchantId);
    await merchantDetails.editAndDiscard({ contactName: 'Temp' });
    await expect(merchantDetails.field('Contact name')).toHaveValue(activeMerchant.contact.name);
  });
});
