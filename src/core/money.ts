/** Converts typed currency text to integer minor units without binary-float rounding. */
export function parseMoney(text: string, scale = 2): number | null {
  const clean = text.trim().replace(/,/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(clean)) return null;
  const [whole, fraction = ''] = clean.split('.');
  if (fraction.length > scale) return null;
  const units = Number(whole) * 10 ** scale + Number(fraction.padEnd(scale, '0'));
  return Number.isSafeInteger(units) && units >= 0 ? units : null;
}

export function formatMoney(minor: number, currency = 'LKR', locale = 'en-LK'): string {
  if (!Number.isSafeInteger(minor)) throw new Error('Money must be an integer number of minor units');
  return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code' }).format(minor / 100);
}

export interface MoneyParts { sign: string; currency: string; whole: string; /** With its point, like ".50"; empty for a currency without cents. */ cents: string }

/** `formatMoney` in pieces, for showing the currency and cents quieter than the figure itself. */
export function moneyParts(minor: number, currency = 'LKR', locale = 'en-LK'): MoneyParts {
  if (!Number.isSafeInteger(minor)) throw new Error('Money must be an integer number of minor units');
  const parts = new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code' }).formatToParts(minor / 100);
  const pick = (...types: string[]) => parts.filter(p => types.includes(p.type)).map(p => p.value).join('');
  return { sign: pick('minusSign'), currency: pick('currency'), whole: pick('integer', 'group'), cents: pick('decimal', 'fraction') };
}

/** An amount without its currency, for places that show the currency on its own: 150,000.00. */
export function formatAmount(minor: number, locale = 'en-LK'): string {
  if (!Number.isSafeInteger(minor)) throw new Error('Money must be an integer number of minor units');
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(minor / 100);
}

export function assertMinorUnits(value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Amount must be a nonnegative integer in minor units');
}

export function normalizeCurrency(value: string): string {
  const code = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) throw new Error('Invalid ISO currency code');
  return code;
}

/** Minor units as plain editable text, like 25000.50, with no currency or separators. */
export function formatMoneyInput(minor: number, scale = 2): string {
  return (minor / 10 ** scale).toFixed(scale);
}
