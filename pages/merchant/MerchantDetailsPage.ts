/** View and update an existing merchant. */
import { expect, type Locator, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { MerchantStatus } from '../../config/constants';
import type { MerchantData } from '../../utils/testDataFactory';
import { BasePage } from '../base/BasePage';

export type MerchantEditableFields = Partial<Pick<MerchantData, 'contactName' | 'contactPhone' | 'contactEmail' | 'category'>>;

export class MerchantDetailsPage extends BasePage {
  protected path = '/merchants';
  readonly statusBadge: Locator;
  private readonly editButton: Locator;
  private readonly saveButton: Locator;

  constructor(page: Page) {
    super(page, getEnv().merchantPortalUrl);
    this.statusBadge = page.getByTestId('merchant-status');
    this.editButton = page.getByRole('button', { name: 'Edit details' });
    this.saveButton = page.getByRole('button', { name: 'Save changes' });
  }

  /** Deep link straight to a merchant instead of searching every time. */
  async openFor(merchantId: string): Promise<this> {
    this.path = `/merchants/${merchantId}`;
    return this.open();
  }

  override async waitForLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(this.statusBadge).toBeVisible();
  }

  field(label: string): Locator {
    return this.page.getByTestId('merchant-summary').getByLabel(label);
  }

  async expectStatus(status: MerchantStatus): Promise<void> {
    await expect(this.statusBadge).toHaveText(status.replace('_', ' '), { ignoreCase: true });
  }

  async update(changes: MerchantEditableFields): Promise<void> {
    await this.editButton.click();
    await this.fillIfPresent(this.page.getByLabel('Contact name'), changes.contactName);
    await this.fillIfPresent(this.page.getByLabel('Contact phone'), changes.contactPhone);
    await this.fillIfPresent(this.page.getByLabel('Contact email'), changes.contactEmail);
    if (changes.category) await this.selectOption(this.page.getByLabel('Merchant category'), changes.category);
    await this.saveButton.click();
    await this.toast.expectSuccess('Merchant updated');
  }

  /** Leaving with unsaved edits raises an in-app confirm dialog. */
  async editAndDiscard(changes: MerchantEditableFields): Promise<void> {
    await this.editButton.click();
    await this.fillIfPresent(this.page.getByLabel('Contact name'), changes.contactName);
    await this.page.getByRole('button', { name: 'Cancel' }).click();
    await this.confirmDialog.expectTitle('Discard changes?');
    await this.confirmDialog.confirm('Discard');
  }

  /** Suspend uses a native browser confirm() - handled with page.once('dialog'). */
  async suspend(reason: string): Promise<void> {
    this.page.once('dialog', (dialog) => {
      this.log.info(`Native dialog: ${dialog.message()}`);
      void dialog.accept();
    });
    await this.page.getByLabel('Suspension reason').fill(reason);
    await this.page.getByRole('button', { name: 'Suspend merchant' }).click();
    await this.toast.expectSuccess('Merchant suspended');
  }

  async goToStoresTab(): Promise<void> {
    await this.page.getByRole('tab', { name: 'Stores' }).click();
  }
}
