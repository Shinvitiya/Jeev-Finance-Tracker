import { parseMoney } from './money';
import { BANKS } from './bank-names';
import type { Direction } from './types';

export interface PreviewBankTransaction {
  bank: string;
  amountMinor: number;
  currency: string;
  direction: Direction;
  merchant: string;
  identifierKind: 'card' | 'bank_account' | null;
  lastFour: string | null;
  autoConfirmEligible: boolean;
  /**
   * Set when the message moves money between the person's own accounts: `cash_out` is an ATM withdrawal (account to Cash),
   * `card_payment` is a payment into a credit card from an unknown source, and `card_cash_deposit` is cash paid in to a card.
   */
  transfer?: 'cash_out' | 'card_payment' | 'card_cash_deposit';
}

/** Exact alert formats, per bank. A message that matches one is safe to read even when the Shortcut can't pass the sender. */
export const KNOWN_TEMPLATES: Record<string, RegExp[]> = {
  COMBANK: [
    /^Dear Cardholder,\s*Purchase at .+? for (?:LKR|Rs\.?|[A-Z]{3})\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s+on\s+\d{1,2}\/\d{1,2}\/\d{2,4}\s+\d{1,2}:\d{2}\s*(?:AM|PM)\s+has been authorised on your debit card ending #\d{4}\.?$/i,
    /^Credit for\s+Rs\.?\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s+to\s+\d{8,16}\s+at\s+\d{1,2}:\d{2}\s+at\s+DIGITAL BANKING DIVISION\.?$/i,
    /^Withdrawal at .+? for LKR\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s+on\s+\d{1,2}\/\d{1,2}\/\d{2,4}\s+\d{1,2}:\d{2}\s*(?:AM|PM)\s+from card ending #\d{4}\.(?:\s+Click link to view the Digital Receipt.*)?$/i,
    /^We wish to confirm a CRM Deposit at \d{1,2}:\d{2} for Rs\.?\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s+through .+? to your account \d\*+\d{4}(?:\s+https?:\/\/\S+)?$/i,
  ],
  HNB: [
    /^Thank you for your payment of LKR\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s+made to Card No\.\s*\d{4}\s+X+\s+X+\s+\d{4}\s+on\s+\d{1,2}-\d{1,2}-\d{2,4}\.?$/i,
  ],
  PEOPLESBANK: [
    /^Dear Sir\/Madam,\s*Your A\/C\s*[\d-]+\*+\d+\s+has been (?:Credited|debited) by Rs\.\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s*\(.+?\)\.(?:\s*\[Av_Bal:.*\])?(?:\s*Thank You for being with us-Peoples Bank)?$/i,
  ],
};

/** The name of a purchase without the phone number and country code that card networks add, like "RAILWAY +14157077675 US". */
function cleanPurchaseMerchant(raw: string | undefined): string | undefined {
  return raw?.replace(/\s*\+\d{6,}/g, '').replace(/\s+(?:LK|US|SG|GB|IN|AE|AU|DE|IE|NL)$/i, '').replace(/\*/g, ' ').replace(/\s+/g, ' ').trim() || undefined;
}

function bankFor(message: string, sender?: string): string | null {
  const senderKey = (sender ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const bySender = BANKS.find(bank => bank.aliases.some(alias => alias === senderKey));
  if (/^HNB\s+SMS\s+Alert\s+VC\s*:/i.test(message)) {
    return bySender && bySender.name !== 'Hatton National Bank' ? null : 'Hatton National Bank';
  }
  if (bySender) return bySender.name;
  const bodyKey = message.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return BANKS.find(bank => bank.aliases.some(alias => alias.length >= 6 && bodyKey.includes(alias)))?.name ?? null;
}

/** Deliberately narrow parser for the visible Expo Go test. */
export function parsePreviewBankMessage(message: string, sender?: string): PreviewBankTransaction | null {
  const text = message.trim();
  if (!text || text.length > 1000) return null;
  const bank = bankFor(text, sender);
  if (!bank || /\b(?:OTP|one[ -]?time|verification|verify|login|password|PIN|CVV|promo|offer|discount|win|prize)\b/i.test(text)) return null;

  // HNB's card alert has no debit verb and includes a second LKR amount for
  // the available balance. Capture only the amount following the merchant.
  if (bank === 'Hatton National Bank' && /^HNB\s+SMS\s+Alert\s+VC\s*:/i.test(text)) {
    const hnb = /^HNB\s+SMS\s+Alert\s+VC\s*:\s*\*\*(\d{4})\s*:\s*(.+?)\s*\(Apprx\)\s*LKR\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*\((\d{1,2}-[A-Za-z]{3}-\d{4}\s+\d{1,2}:\d{2}:\d{2}\s*(?:AM|PM))\)(.*)$/i.exec(text);
    if (!hnb) return null;
    const amountMinor = parseMoney(hnb[3]);
    const merchant = hnb[2].trim();
    if (amountMinor == null || amountMinor <= 0 || !merchant) return null;
    const balanceTail = /^\s+Av\.Bal\s*:\s*LKR\s*[0-9][0-9,]*(?:\.[0-9]{1,2})?\s+Hot\s+Line\s*:\s*\d{8,12}\.?\s*$/i.test(hnb[5]);
    // A machine at an HNB branch with "CRM" in its name is a cash deposit into the card, not a purchase.
    if (/\bCRM\b/i.test(merchant)) {
      return { bank, amountMinor, currency: 'LKR', direction: 'transfer', merchant: 'Credit card payment', identifierKind: 'card', lastFour: hnb[1], autoConfirmEligible: balanceTail, transfer: 'card_cash_deposit' };
    }
    return { bank, amountMinor, currency: 'LKR', direction: 'expense', merchant,
      identifierKind: 'card', lastFour: hnb[1], autoConfirmEligible: balanceTail };
  }

  const trusted = BANKS.find(item => item.name === bank)?.aliases.some(alias => alias === (sender ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')) ?? false;

  // Commercial Bank ATM withdrawal: money leaves the account and becomes cash.
  const atm = /^Withdrawal at .+? for LKR\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s+on\s+.+?\s+from card ending #(\d{4})\./i.exec(text);
  if (bank === 'Commercial Bank' && atm && KNOWN_TEMPLATES.COMBANK[2].test(text)) {
    const amountMinor = parseMoney(atm[1]);
    if (amountMinor == null || amountMinor <= 0) return null;
    return { bank, amountMinor, currency: 'LKR', direction: 'transfer', merchant: 'ATM withdrawal', identifierKind: 'card', lastFour: atm[2], autoConfirmEligible: trusted, transfer: 'cash_out' };
  }
  // Commercial Bank cash deposit machine confirmation.
  const crm = /^We wish to confirm a CRM Deposit at \d{1,2}:\d{2} for Rs\.?\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s+through .+? to your account \d\*+(\d{4})/i.exec(text);
  if (bank === 'Commercial Bank' && crm && KNOWN_TEMPLATES.COMBANK[3].test(text)) {
    const amountMinor = parseMoney(crm[1]);
    if (amountMinor == null || amountMinor <= 0) return null;
    return { bank, amountMinor, currency: 'LKR', direction: 'income', merchant: 'Cash deposit', identifierKind: 'bank_account', lastFour: crm[2], autoConfirmEligible: trusted };
  }
  // HNB: a payment made to the person's own credit card.
  const hnbPayment = /^Thank you for your payment of LKR\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s+made to Card No\.\s*\d{4}\s+X+\s+X+\s+(\d{4})\s+on/i.exec(text);
  if (bank === 'Hatton National Bank' && hnbPayment && KNOWN_TEMPLATES.HNB[0].test(text)) {
    const amountMinor = parseMoney(hnbPayment[1]);
    if (amountMinor == null || amountMinor <= 0) return null;
    return { bank, amountMinor, currency: 'LKR', direction: 'transfer', merchant: 'Credit card payment', identifierKind: 'card', lastFour: hnbPayment[2], autoConfirmEligible: trusted, transfer: 'card_payment' };
  }
  // People's Bank shows only the end of the account number, so it can't name the account; the bank's single account is used.
  const peoples = /^Dear Sir\/Madam,\s*Your A\/C\s*[\d-]+\*+\d+\s+has been (Credited|debited) by Rs\.\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\s*\((.+?)\)\./i.exec(text);
  if (bank === "People's Bank" && peoples && KNOWN_TEMPLATES.PEOPLESBANK[0].test(text)) {
    const amountMinor = parseMoney(peoples[2]);
    if (amountMinor == null || amountMinor <= 0) return null;
    const credit = /^credited$/i.test(peoples[1]);
    if (!credit && /cash\s*withd/i.test(peoples[3])) {
      return { bank, amountMinor, currency: 'LKR', direction: 'transfer', merchant: 'Cash withdrawal', identifierKind: null, lastFour: null, autoConfirmEligible: false, transfer: 'cash_out' };
    }
    return { bank, amountMinor, currency: 'LKR', direction: credit ? 'income' : 'expense', merchant: credit ? (/slips/i.test(peoples[3]) ? 'Bank credit (SLIPS)' : 'Bank credit') : 'Bank debit', identifierKind: null, lastFour: null, autoConfirmEligible: false };
  }

  const debit = /\b(?:debit(?:ed)?|withdrawn|spent|purchase|charged)\b/i.exec(text);
  const credit = /\b(?:credit(?:ed)?|deposited|received)\b/i.exec(text);
  const reversal = /\b(?:refund(?:ed)?|revers(?:al|ed))\b/i.exec(text);
  const action = reversal ?? debit ?? credit;
  if (!action) return null;
  const direction: Direction = reversal ? 'refund' : debit && credit ? 'transfer' : debit ? 'expense' : 'income';

  const amountPattern = /\b(LKR|Rs\.?|USD|EUR|GBP)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)\b/gi;
  const amounts: RegExpExecArray[] = [];
  let match: RegExpExecArray | null;
  while ((match = amountPattern.exec(text)) !== null) amounts.push(match);
  const nearest = amounts.sort((a, b) => Math.abs((a.index ?? 0) - action.index) - Math.abs((b.index ?? 0) - action.index))[0];
  if (!nearest || Math.abs((nearest.index ?? 0) - action.index) > 100) return null;
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(nearest[2])) return null;
  const amountMinor = parseMoney(nearest[2]);
  if (amountMinor == null || amountMinor <= 0) return null;
  const currency = /^rs/i.test(nearest[1]) ? 'LKR' : nearest[1].toUpperCase();

  const card = /\bcard\s+(?:ending\s*(?:in)?|ends\s+in)\s*#?\s*(\d{4})\b/i.exec(text)?.[1]
    ?? /\bcard\s*(?:no\.?\s*)?(?:[xX*•-]{2,}\s*)(\d{4})\b/i.exec(text)?.[1];
  const account = /\b(?:to|account(?:\s*no\.?)?|a\/?c)\s*(?:no\.?\s*)?(\d{8,16})\b/i.exec(text)?.[1]
    ?? /\b(?:a\/?c|account)\s*(?:no\.?\s*)?(?:[xX*•-]{2,}\s*)(\d{4})\b/i.exec(text)?.[1];
  const identifierKind = card ? 'card' : account ? 'bank_account' : null;
  const lastFour = card ?? account?.slice(-4) ?? null;
  const purchaseMerchant = cleanPurchaseMerchant(/\bpurchase\s+at\s+(.+?)\s+for\s+(?:LKR|Rs\.?|[A-Z]{3})\s*\d/i.exec(text)?.[1]);
  const genericMerchant = /\b(?:at|to|from)\s+([A-Z][A-Z0-9 &.'-]{2,40})(?=\s*(?:\.|,|\b(?:on|ref|balance|available|card|account)\b|$))/i.exec(text)?.[1];
  const merchant = /^\s*credit\s+for\s+/i.test(text) ? 'Bank transfer received'
    : (purchaseMerchant ?? genericMerchant)?.trim().replace(/[.,\s]+$/g, '') || 'Bank transaction';
  const senderKey = (sender ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const trustedSender = BANKS.find(item => item.name === bank)?.aliases.some(alias => alias === senderKey) ?? false;
  const purchaseTemplate = KNOWN_TEMPLATES.COMBANK[0].test(text);
  const creditTemplate = KNOWN_TEMPLATES.COMBANK[1].test(text);
  const autoConfirmEligible = bank === 'Commercial Bank' && trustedSender && currency === 'LKR'
    && ((purchaseTemplate && direction === 'expense' && identifierKind === 'card' && merchant !== 'Bank transaction')
      || (creditTemplate && direction === 'income' && identifierKind === 'bank_account'));
  return { bank, amountMinor, currency, direction, merchant, identifierKind, lastFour, autoConfirmEligible };
}
