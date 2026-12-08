/** Card schemes a card can belong to, in the order the add-account form offers them. LankaPay is Sri Lanka's own. */
export const CARD_NETWORKS = [
  { id: 'visa', label: 'Visa' },
  { id: 'mastercard', label: 'Mastercard' },
  { id: 'amex', label: 'American Express' },
  { id: 'unionpay', label: 'UnionPay' },
  { id: 'lankapay', label: 'LankaPay' },
  { id: 'jcb', label: 'JCB' },
  { id: 'diners', label: 'Diners Club' },
  { id: 'discover', label: 'Discover' },
] as const;

export type CardNetwork = (typeof CARD_NETWORKS)[number]['id'];
