/**
 * Parent-child merchant hierarchy: a parent (head office) has one or more child merchants (stores).
 * Children inherit settlement and capabilities from the parent unless overridden.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { DataTable } from '../../components/DataTable';
import { BasePage } from '../base/BasePage';

export class MerchantHierarchyPage extends BasePage {
  protected path = '/merchants';
  readonly children: DataTable;
  readonly parentLink: Locator;
  private readonly linkChildButton: Locator;

  constructor(page: Page) {
    super(page, getEnv().merchantPortalUrl);
    this.children = new DataTable(page, 'child-merchants');
    this.parentLink = page.getByTestId('parent-merchant-link');
    this.linkChildButton = page.getByRole('button', { name: 'Link existing store' });
  }

  async openFor(merchantId: string): Promise<this> {
    this.path = `/merchants/${merchantId}/hierarchy`;
    return this.open();
  }

  override async waitForLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Merchant hierarchy' })).toBeVisible();
  }

  async linkExistingChild(childMerchantId: string): Promise<void> {
    await this.linkChildButton.click();
    await this.page.getByRole('dialog').getByLabel('Store merchant ID').fill(childMerchantId);
    await this.confirmDialog.confirm('Link');
    await this.toast.expectSuccess('Store linked');
  }

  async unlinkChild(childMerchantId: string): Promise<void> {
    await this.children.row(childMerchantId).getByRole('button', { name: 'Unlink' }).click();
    await this.confirmDialog.expectTitle('Unlink store?');
    await this.confirmDialog.confirm('Unlink');
  }

  async expectChild(childMerchantId: string): Promise<void> {
    await this.children.expectRowVisible(childMerchantId);
  }

  async expectParent(parentMerchantId: string): Promise<void> {
    await expect(this.parentLink).toHaveText(parentMerchantId);
  }

  async expectInheritedSettlement(childMerchantId: string): Promise<void> {
    expect(await this.children.cell(childMerchantId, 'Settlement')).toBe('Inherited from parent');
  }
}
