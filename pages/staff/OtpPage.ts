/** OTP verification step after payment confirmation. */
import { expect, type Locator, type Page } from '@playwright/test';
import { getEnv } from '../../config/environments';
import { BasePage } from '../base/BasePage';

export class OtpPage extends BasePage {
  protected readonly path = '/payment/verify';
  private readonly otpInput: Locator;
  private readonly verifyButton: Locator;
  private readonly resendLink: Locator;
  readonly errorMessage: Locator;
  readonly attemptsLeft: Locator;

  constructor(page: Page) {
    super(page, getEnv().staffPortalUrl);
    this.otpInput = page.getByLabel('Verification code');
    this.verifyButton = page.getByRole('button', { name: 'Verify' });
    this.resendLink = page.getByRole('button', { name: 'Resend code' });
    this.errorMessage = page.getByTestId('otp-error');
    this.attemptsLeft = page.getByTestId('otp-attempts-left');
  }

  override async waitForLoaded(): Promise<void> {
    await expect(this.page.getByRole('heading', { name: 'Verify payment' })).toBeVisible();
    await expect(this.otpInput).toBeEditable();
  }

  async enterOtp(otp: string): Promise<void> {
    await this.otpInput.fill(otp);
    await this.verifyButton.click();
  }

  async expectInvalidOtp(): Promise<void> {
    await expect(this.errorMessage).toHaveText('The code you entered is incorrect');
  }

  async resend(): Promise<void> {
    await this.resendLink.click();
    await this.toast.expectSuccess('A new code has been sent');
  }

  async maskedDestination(): Promise<string> {
    return (await this.page.getByTestId('otp-destination').textContent())?.trim() ?? '';
  }
}
