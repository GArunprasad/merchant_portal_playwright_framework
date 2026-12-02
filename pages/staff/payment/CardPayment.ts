import type { Page } from '@playwright/test';
import type { CardDetails } from '../../../utils/testDataFactory';
import { maskCardNumber } from '../../../utils/masking';
import type { PaymentMethod } from './PaymentMethod';

/** Card fields live in the payment gateway's hosted iframe, so we use frameLocator. */
export class CardPayment implements PaymentMethod {
  readonly type = 'CARD' as const;
  readonly optionLabel = 'Card';

  constructor(private readonly card: CardDetails) {}

  async fill(page: Page): Promise<void> {
    const frame = page.frameLocator('iframe[title="Secure card payment"]');
    await frame.getByLabel('Card number').fill(this.card.cardNumber);
    await frame.getByLabel('Expiry (MM/YY)').fill(this.card.expiry);
    await frame.getByLabel('CVV').fill(this.card.cvv);
    await frame.getByLabel('Name on card').fill(this.card.nameOnCard);
  }

  expectedConfirmationText(): string {
    return `ending ${this.card.cardNumber.slice(-4)}`;
  }

  describe(): string {
    return `Card ${maskCardNumber(this.card.cardNumber)}`;
  }
}
