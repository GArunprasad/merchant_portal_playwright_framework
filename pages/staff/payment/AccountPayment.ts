import type { Page } from '@playwright/test';
import type { AccountDetails } from '../../../utils/testDataFactory';
import { maskAccountNumber } from '../../../utils/masking';
import type { PaymentMethod } from './PaymentMethod';

/** Pay from the customer's existing credit account (account number + BSB). */
export class AccountPayment implements PaymentMethod {
  readonly type = 'ACCOUNT' as const;
  readonly optionLabel = 'Account';

  constructor(private readonly account: AccountDetails) {}

  async fill(page: Page): Promise<void> {
    await page.getByLabel('Account number').fill(this.account.accountNumber);
    await page.getByLabel('BSB').fill(this.account.bsb);
    await page.getByLabel('Account name').fill(this.account.accountName);
    await page.getByLabel('I confirm the customer authorised this payment').check();
  }

  expectedConfirmationText(): string {
    return `Account ${maskAccountNumber(this.account.accountNumber)}`;
  }

  describe(): string {
    return this.expectedConfirmationText();
  }
}
