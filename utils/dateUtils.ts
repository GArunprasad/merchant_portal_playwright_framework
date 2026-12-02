/** Date helpers used for test data, API payloads and DynamoDB TTLs. */
export const DateUtils = {
  nowIso(): string {
    return new Date().toISOString();
  },
  /** yyyy-MM-dd in UTC, used in API payloads. */
  today(): string {
    return new Date().toISOString().slice(0, 10);
  },
  addDays(days: number, from: Date = new Date()): Date {
    const d = new Date(from);
    d.setUTCDate(d.getUTCDate() + days);
    return d;
  },
  addMinutes(minutes: number, from: Date = new Date()): Date {
    return new Date(from.getTime() + minutes * 60_000);
  },
  /** DynamoDB TTL attribute expects epoch seconds. */
  epochSeconds(date: Date = new Date()): number {
    return Math.floor(date.getTime() / 1000);
  },
  /** Card expiry in MM/YY, n years from now. */
  cardExpiry(yearsAhead = 3): string {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = String((d.getFullYear() + yearsAhead) % 100).padStart(2, '0');
    return `${mm}/${yy}`;
  },
  /** Compact stamp for unique IDs, e.g. 20261120T093512. */
  stamp(): string {
    return new Date().toISOString().replace(/[-:]/g, '').slice(0, 15);
  },
  isWithinSeconds(isoA: string, isoB: string, seconds: number): boolean {
    return Math.abs(new Date(isoA).getTime() - new Date(isoB).getTime()) <= seconds * 1000;
  },
};
