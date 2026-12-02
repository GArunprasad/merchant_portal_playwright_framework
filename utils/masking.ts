/**
 * PCI-safe masking. Anything that may contain a card number, CVV, OTP, token or password
 * goes through these helpers before it reaches a log line, report attachment or notification.
 */
const CARD_NUMBER = /\b(\d{6})\d{3,9}(\d{4})\b/g;
const SENSITIVE_KEYS = ['cardnumber', 'pan', 'cvv', 'cvc', 'otp', 'password', 'token', 'secret', 'authorization', 'accountnumber'];

export function maskCardNumber(pan: string): string {
  const digits = pan.replace(/\D/g, '');
  if (digits.length < 12) return '****';
  return `${digits.slice(0, 6)}${'*'.repeat(digits.length - 10)}${digits.slice(-4)}`;
}

export function maskAccountNumber(accountNumber: string): string {
  return accountNumber.length <= 4 ? '****' : `${'*'.repeat(accountNumber.length - 4)}${accountNumber.slice(-4)}`;
}

/** Masks card numbers that appear anywhere in free text. */
export function maskText(text: string): string {
  return text.replace(CARD_NUMBER, (_m, first6: string, last4: string) => `${first6}******${last4}`);
}

/** Deep-clones an object and masks values whose key looks sensitive. */
export function maskObject<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v: unknown) => maskObject(v)) as T;
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      const isSensitive = SENSITIVE_KEYS.some((k) => key.toLowerCase().includes(k));
      if (isSensitive && typeof val === 'string') {
        out[key] = key.toLowerCase().includes('card') || key.toLowerCase() === 'pan' ? maskCardNumber(val) : '****';
      } else {
        out[key] = maskObject(val);
      }
    }
    return out as T;
  }
  return (typeof value === 'string' ? maskText(value) : value) as T;
}
