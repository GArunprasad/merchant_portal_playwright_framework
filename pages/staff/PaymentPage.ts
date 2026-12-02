/** Staff Portal payment step. Works with any PaymentMethod implementation. */
import { expect, type Locator, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { BasePage } from '../base/BasePage';
import type { PaymentMethod } from './payment/PaymentMethod';

export class PaymentPage extends BasePage {
  protected readonly path = '/payment';
  readonly amountDue: Locator;
  private readonly payButton: Locator;

  constructor(page: Page) {
    super(page, getEnv().staffPortalUrl);
    this.amountDue = page.getByTestId('amount-due');
    this.payButton = page.getByRole('button', { name: /^Pay / });
  }

  override async waitForLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Payment' })).toBeVisible();
  }

  /** Polymorphic: CardPayment and AccountPayment both work here. */
  async pay(method: PaymentMethod): Promise<void> {
    this.log.info(`Paying with ${method.describe()}`);
    await this.page.getByRole('radio', { name: method.optionLabel }).check();
    await method.fill(this.page);
    await this.payButton.click();
    // the portal asks for confirmation in an in-app modal before sending the OTP
    await this.confirmDialog.expectTitle('Confirm payment');
    await this.confirmDialog.confirm('Confirm and send code');
  }

  async expectAmountDue(amount: number): Promise<void> {
    await expect(this.amountDue).toContainText(amount.toFixed(2));
  }

  /** Printing the receipt opens a popup window. */
  async openPrintableQuote(): Promise<Page> {
    const popupPromise = this.page.waitForEvent('popup');
    await this.page.getByRole('button', { name: 'Print quote' }).click();
    const popup = await popupPromise;
    await popup.waitForLoadState();
    return popup;
  }
}
