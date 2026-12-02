import { expect, type Locator, type Page } from '@playwright/test';

/** Generic grid used for merchant search results, child merchant list and order history. */
export class DataTable {
  private readonly root: Locator;

  constructor(page: Page, testId: string) {
    this.root = page.getByTestId(testId);
  }

  row(text: string | RegExp): Locator {
    return this.root.getByRole('row').filter({ hasText: text });
  }

  async expectRowCount(count: number): Promise<void> {
    // header row + data rows
    await expect(this.root.getByRole('row')).toHaveCount(count + 1);
  }

  async expectRowVisible(text: string | RegExp): Promise<void> {
    await expect(this.row(text)).toBeVisible();
  }

  async cell(rowText: string | RegExp, column: string): Promise<string> {
    const headers = await this.root.getByRole('columnheader').allTextContents();
    const index = headers.findIndex((h) => h.trim() === column);
    if (index < 0) throw new Error(`Column "${column}" not found. Columns: ${headers.join(', ')}`);
    return (await this.row(rowText).getByRole('cell').nth(index).textContent())?.trim() ?? '';
  }

  async openRow(text: string | RegExp): Promise<void> {
    await this.row(text).getByRole('link').first().click();
  }
}
