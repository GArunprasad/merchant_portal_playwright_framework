import { expect, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { BaseLoginPage } from '../base/BaseLoginPage';

export class MerchantLoginPage extends BaseLoginPage {
  constructor(page: Page) {
    super(page, getEnv().merchantPortalUrl);
  }

  protected override async expectLanded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/merchants/);
    await expect(this.page.getByRole('heading', { name: 'Merchants' })).toBeVisible();
  }
}
