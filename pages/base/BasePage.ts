/**
 * BasePage - parent of every page object (inheritance + abstraction).
 * Holds the Page, shared components and common actions. Child pages declare their own
 * locators and business methods and must say how to recognise themselves (isLoaded).
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { Timeouts } from '../../config/timeouts';
import { createLogger, type Logger } from '../../utils/logger';
import { Toast } from '../../components/Toast';
import { ConfirmDialog } from '../../components/ConfirmDialog';

export abstract class BasePage {
  protected readonly log: Logger;
  readonly toast: Toast;
  readonly confirmDialog: ConfirmDialog;
  protected readonly spinner: Locator;

  /** Relative path of the page, e.g. '/merchants/new'. */
  protected abstract readonly path: string;

  constructor(
    protected readonly page: Page,
    protected readonly baseUrl: string,
  ) {
    this.log = createLogger(this.constructor.name);
    this.toast = new Toast(page);
    this.confirmDialog = new ConfirmDialog(page);
    this.spinner = page.getByTestId('loading-spinner');
  }

  /** Each page decides what "loaded" means (a heading, a form, a table). */
  abstract waitForLoaded(): Promise<void>;

  async open(query = ''): Promise<this> {
    this.log.info(`Opening ${this.path}${query}`);
    await this.page.goto(`${this.baseUrl}${this.path}${query}`, { timeout: Timeouts.navigation });
    await this.waitForLoaded();
    return this;
  }

  async waitForSpinnerToDisappear(): Promise<void> {
    await expect(this.spinner).toBeHidden({ timeout: Timeouts.navigation });
  }

  async expectUrlContains(fragment: string | RegExp): Promise<void> {
    await expect(this.page).toHaveURL(typeof fragment === 'string' ? new RegExp(fragment) : fragment);
  }

  /** Fill helper that clears first and supports optional values from test data. */
  protected async fillIfPresent(locator: Locator, value: string | undefined): Promise<void> {
    if (value === undefined) return;
    await locator.fill(value);
  }

  protected async selectOption(locator: Locator, value: string): Promise<void> {
    await locator.selectOption(value);
  }

  get currentUrl(): string {
    return this.page.url();
  }
}
