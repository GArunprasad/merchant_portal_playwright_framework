import { expect, type Locator, type Page } from '@playwright/test';

/** Success/error toast shown by both portals after save actions. */
export class Toast {
  private readonly root: Locator;

  constructor(page: Page) {
    this.root = page.getByRole('status');
  }

  async expectSuccess(message: string | RegExp): Promise<void> {
    await expect(this.root).toContainText(message);
    await expect(this.root).toHaveAttribute('data-variant', 'success');
  }

  async expectError(message: string | RegExp): Promise<void> {
    await expect(this.root).toContainText(message);
    await expect(this.root).toHaveAttribute('data-variant', 'error');
  }
}
