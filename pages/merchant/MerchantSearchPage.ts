import { expect, type Locator, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { DataTable } from '../../components/DataTable';
import { SideNav } from '../../components/SideNav';
import { BasePage } from '../base/BasePage';

/** Merchant list / landing page after login. */
export class MerchantSearchPage extends BasePage {
  protected readonly path = '/merchants';
  readonly nav: SideNav;
  readonly results: DataTable;
  private readonly searchBox: Locator;
  private readonly onboardButton: Locator;

  constructor(page: Page) {
    super(page, getEnv().merchantPortalUrl);
    this.nav = new SideNav(page);
    this.results = new DataTable(page, 'merchant-results');
    this.searchBox = page.getByPlaceholder('Search by merchant ID, name or ABN');
    this.onboardButton = page.getByRole('button', { name: 'Onboard merchant' });
  }

  override async waitForLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Merchants' })).toBeVisible();
  }

  async search(term: string): Promise<void> {
    await this.searchBox.fill(term);
    await this.searchBox.press('Enter');
    await this.waitForSpinnerToDisappear();
  }

  async openMerchant(merchantId: string): Promise<void> {
    await this.search(merchantId);
    await this.results.openRow(merchantId);
  }

  async startOnboarding(): Promise<void> {
    await this.onboardButton.click();
  }
}
