/** What a new transaction starts with when it is opened to add something in particular, like the amount a balance check found missing. */
export interface TransactionStart { amountMinor: number; accountId: string; mode: 'expense' | 'income' | 'card_payment' }

/** Handed over in memory rather than in the address, so amounts never end up in the server's logs. */
let waiting: TransactionStart | null = null;

/** Call this right before opening /transaction/new. The form that opens next takes it. */
export function startNextWith(start: TransactionStart): void { waiting = start; }
export const waitingStart = (): TransactionStart | null => waiting;
export function startTaken(): void { waiting = null; }
