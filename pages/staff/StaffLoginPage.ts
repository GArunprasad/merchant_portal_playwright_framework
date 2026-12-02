import { expect, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { BaseLoginPage } from '../base/BaseLoginPage';

export class StaffLoginPage extends BaseLoginPage {
  constructor(page: Page) {
    super(page, getEnv().staffPortalUrl);
  }

  protected override async expectLanded(): Promise<void> {
    await expect(this.page).toHaveURL(/\/orders/);
    await expect(this.page.getByRole('button', { name: 'New order' })).toBeVisible();
  }
}
