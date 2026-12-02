/** Staff Portal: create an order on behalf of a customer for a selected merchant. */
import { expect, type Locator, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import type { CustomerData, OrderData } from '../../utils/testDataFactory';
import { BasePage } from '../base/BasePage';

export class OrderCreatePage extends BasePage {
  protected readonly path = '/orders/new';
  readonly orderTotal: Locator;
  readonly orderIdLabel: Locator;
  private readonly continueToPayment: Locator;

  constructor(page: Page) {
    super(page, getEnv().staffPortalUrl);
    this.orderTotal = page.getByTestId('order-total');
    this.orderIdLabel = page.getByTestId('order-id');
    this.continueToPayment = page.getByRole('button', { name: 'Continue to payment' });
  }

  override async waitForLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Create order' })).toBeVisible();
  }

  async selectMerchant(merchantId: string): Promise<void> {
    await this.page.getByLabel('Merchant').fill(merchantId);
    await this.page.getByRole('option', { name: new RegExp(merchantId) }).click();
  }

  async enterCustomer(c: CustomerData): Promise<void> {
    await this.page.getByLabel('First name').fill(c.firstName);
    await this.page.getByLabel('Last name').fill(c.lastName);
    await this.page.getByLabel('Email').fill(c.email);
    await this.page.getByLabel('Mobile').fill(c.mobile);
    await this.page.getByLabel('Date of birth').fill(c.dateOfBirth);
  }

  async addItems(items: OrderData['items']): Promise<void> {
    for (const [i, item] of items.entries()) {
      if (i > 0) await this.page.getByRole('button', { name: 'Add item' }).click();
      const row = this.page.getByTestId(`order-item-${i}`);
      await row.getByLabel('SKU').fill(item.sku);
      await row.getByLabel('Description').fill(item.description);
      await row.getByLabel('Quantity').fill(String(item.quantity));
      await row.getByLabel('Unit price').fill(item.unitPrice.toFixed(2));
    }
  }

  async expectTotal(amount: number): Promise<void> {
    await expect(this.orderTotal).toHaveText(`$${amount.toLocaleString('en-AU', { minimumFractionDigits: 2 })}`);
  }

  /** Creates the order and returns the generated order ID. */
  async createOrder(order: OrderData): Promise<string> {
    await this.selectMerchant(order.merchantId);
    await this.enterCustomer(order.customer);
    await this.addItems(order.items);
    await this.page.getByLabel('Order reference').fill(order.reference);
    await this.continueToPayment.click();
    await expect(this.orderIdLabel).toHaveText(/^ORD-\d+/);
    const orderId = (await this.orderIdLabel.textContent())?.trim() ?? '';
    this.log.info(`Created order ${orderId}`);
    return orderId;
  }
}
