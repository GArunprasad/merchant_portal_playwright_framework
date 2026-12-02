import { expect, type Locator, type Page } from '@playwright/test';

/** In-app (HTML) modal dialog, e.g. "Confirm payment" or "Discard changes?". */
export class ConfirmDialog {
  private readonly root: Locator;

  constructor(page: Page) {
    this.root = page.getByRole('dialog');
  }

  async expectTitle(title: string | RegExp): Promise<void> {
    await expect(this.root.getByRole('heading')).toHaveText(title);
  }

  async confirm(buttonName: string | RegExp = /confirm|yes/i): Promise<void> {
    await this.root.getByRole('button', { name: buttonName }).click();
    await expect(this.root).toBeHidden();
  }

  async cancel(): Promise<void> {
    await this.root.getByRole('button', { name: /cancel|no/i }).click();
    await expect(this.root).toBeHidden();
  }
}
