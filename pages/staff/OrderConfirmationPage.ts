import { expect, type Locator, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { OrderStatus } from '../../config/constants';
import { BasePage } from '../base/BasePage';
import type { PaymentMethod } from './payment/PaymentMethod';

export class OrderConfirmationPage extends BasePage {
  protected readonly path = '/orders/confirmation';
  readonly status: Locator;
  readonly receiptNumber: Locator;
  readonly paidWith: Locator;

  constructor(page: Page) {
    super(page, getEnv().staffPortalUrl);
    this.status = page.getByTestId('order-status');
    this.receiptNumber = page.getByTestId('receipt-number');
    this.paidWith = page.getByTestId('paid-with');
  }

  override async waitForLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Payment successful' })).toBeVisible();
  }

  async expectPaid(orderId: string, method: PaymentMethod): Promise<string> {
    await this.waitForLoaded();
    await expect(this.page.getByTestId('order-id')).toHaveText(orderId);
    await expect(this.status).toHaveText(OrderStatus.Paid, { ignoreCase: true });
    await expect(this.paidWith).toContainText(method.expectedConfirmationText());
    return (await this.receiptNumber.textContent())?.trim() ?? '';
  }

  /** The receipt opens in a new browser tab. */
  async openReceiptInNewTab(): Promise<Page> {
    const [receiptTab] = await Promise.all([
      this.page.context().waitForEvent('page'),
      this.page.getByRole('link', { name: 'View receipt' }).click(),
    ]);
    await receiptTab.waitForLoadState('domcontentloaded');
    return receiptTab;
  }
}
