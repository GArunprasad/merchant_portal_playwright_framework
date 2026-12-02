import type { Locator, Page } from '@playwright/test';

/** Left navigation shared by both portals. */
export class SideNav {
  private readonly root: Locator;

  constructor(page: Page) {
    this.root = page.getByRole('navigation', { name: 'Main' });
  }

  async goTo(item: string): Promise<void> {
    await this.root.getByRole('link', { name: item }).click();
  }

  userMenu(): Locator {
    return this.root.getByRole('button', { name: /account|profile/i });
  }
}
