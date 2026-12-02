/**
 * Both portals share the same login widget, so the logic lives once here and
 * MerchantLoginPage / StaffLoginPage only provide the URL and landing check (inheritance).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import type { PortalUser } from '../../config/environments';
import { BasePage } from './BasePage';

export abstract class BaseLoginPage extends BasePage {
  protected readonly path = '/login';
  private readonly username: Locator;
  private readonly password: Locator;
  private readonly signIn: Locator;
  readonly errorBanner: Locator;

  constructor(page: Page, baseUrl: string) {
    super(page, baseUrl);
    this.username = page.getByLabel('Email or username');
    this.password = page.getByLabel('Password');
    this.signIn = page.getByRole('button', { name: 'Sign in' });
    this.errorBanner = page.getByRole('alert');
  }

  /** Where the user lands after a successful login - differs per portal. */
  protected abstract expectLanded(): Promise<void>;

  override async waitForLoaded(): Promise<void> {
    await expect(this.signIn).toBeVisible();
  }

  async login(user: PortalUser): Promise<void> {
    await this.username.fill(user.username);
    await this.password.fill(user.password);
    await this.signIn.click();
    await this.expectLanded();
  }

  async loginExpectingError(user: PortalUser): Promise<string> {
    await this.username.fill(user.username);
    await this.password.fill(user.password);
    await this.signIn.click();
    await expect(this.errorBanner).toBeVisible();
    return (await this.errorBanner.textContent()) ?? '';
  }
}
