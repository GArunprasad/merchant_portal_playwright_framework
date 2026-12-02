/**
 * PaymentMethod - the interface every payment option implements (interface + polymorphism).
 * PaymentPage.pay(method) doesn't care whether it's a card or an account; it calls
 * the same methods and each implementation fills its own fields.
 */
import type { Page } from '@playwright/test';

export type PaymentMethodType = 'CARD' | 'ACCOUNT';

export interface PaymentMethod {
  readonly type: PaymentMethodType;
  /** Label of the radio/tab used to pick this option on the payment page. */
  readonly optionLabel: string;
  /** Fill the method-specific fields. */
  fill(page: Page): Promise<void>;
  /** What the confirmation page should show, e.g. 'Visa ending 1111'. */
  expectedConfirmationText(): string;
  /** Masked, log-safe description, e.g. 'Card 411111******1111'. */
  describe(): string;
}
