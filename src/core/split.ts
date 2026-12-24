import { paidMinor } from './ious';
import { formatMoney } from './money';
import { readTags } from './tags';
import type { IouRow, TransactionRow } from './types';

/*
 * A bill you paid for other people too. Each person's part is its own "to receive" entry, and the transaction lists them in
 * `tags_json` as `split:<json>`, so it syncs and is backed up without a table of its own. The whole bill leaves the account, but
 * only your part of it counts as spending.
 */

const PREFIX = 'split:';

/** One person's part of the bill. */
export interface SplitShare {
  /** The "to receive" entry it made. That can be gone, when it was deleted after being paid. */
  iou: string;
  name: string;
  minor: number;
}

export interface Split { equal: boolean; people: SplitShare[] }

const isSplitTag = (tag: unknown): tag is string => typeof tag === 'string' && tag.startsWith(PREFIX);

function isShare(value: unknown): value is SplitShare {
  const share = value as SplitShare | null;
  return !!share && typeof share === 'object' && typeof share.iou === 'string' && typeof share.name === 'string' && Number.isSafeInteger(share.minor) && share.minor > 0;
}

/** How a transaction is split, or null when it isn't. Only an expense can be. */
export function splitOf(t: Pick<TransactionRow, 'direction' | 'tags_json'>): Split | null {
  // Checked first because this runs for every transaction each time spending is added up.
  if (t.direction !== 'expense' || !t.tags_json.includes(PREFIX)) return null;
  const tag = readTags(t.tags_json).find(isSplitTag);
  if (!tag) return null;
  try {
    const stored = JSON.parse(tag.slice(PREFIX.length)) as { equal?: unknown; people?: unknown } | null;
    const people = Array.isArray(stored?.people) ? stored.people.filter(isShare) : [];
    return people.length ? { equal: stored?.equal === true, people } : null;
  } catch { return null; }
}

/** `tagsJson` with its split set, or taken away with null. Other tags are left alone. */
export function withSplit(tagsJson: string, split: Split | null): string {
  const others = readTags(tagsJson).filter(tag => !isSplitTag(tag));
  return JSON.stringify(split?.people.length ? [...others, PREFIX + JSON.stringify(split)] : others);
}

const sum = (people: readonly { minor: number }[]) => people.reduce((total, p) => total + p.minor, 0);

/** The part of an amount that is your own spending: all of it, unless it was split. */
export function ownShare(t: Pick<TransactionRow, 'direction' | 'tags_json' | 'amount_minor'>): number {
  const split = splitOf(t);
  return split ? Math.max(0, t.amount_minor - sum(split.people)) : t.amount_minor;
}

/** What each of the others owes when a bill is shared equally with you. The cents that don't divide are yours. */
export function equalShare(totalMinor: number, others: number): number {
  return Math.floor(totalMinor / (others + 1));
}

/** Someone in the split as the form has them. */
export interface SplitPerson {
  /** Their "to receive" entry, or null for someone just added. */
  iou: string | null;
  name: string;
  minor: number;
}

export interface SplitInput { equal: boolean; people: SplitPerson[] }

/** The split of a stored transaction, with each name as it is now in To receive. */
export function splitInput(t: TransactionRow, ious: readonly IouRow[]): SplitInput | null {
  const split = splitOf(t);
  return split && { equal: split.equal, people: split.people.map(p => ({ ...p, name: ious.find(i => i.id === p.iou)?.person ?? p.name })) };
}

/** What someone has already paid of their share. An entry is only gone once its share was paid, so that counts as all of it. */
function paidOf(share: SplitShare, ious: readonly IouRow[]): number {
  const iou = ious.find(i => i.id === share.iou);
  return iou ? paidMinor(iou) : share.minor;
}

/** The first problem with splitting a bill this way, or null when it is fine. `before` is the transaction being edited, if any. */
export function splitProblem(totalMinor: number, input: SplitInput | null, before: TransactionRow | undefined, ious: readonly IouRow[]): string | null {
  const people = input?.people ?? [];
  if (input && !people.length) return 'Add who is sharing this bill';
  for (const person of people) {
    if (!person.name.trim()) return people.length === 1 ? 'Enter who is sharing this bill' : 'Enter a name for everyone sharing this bill';
    if (!Number.isSafeInteger(person.minor) || person.minor <= 0) return `Enter how much ${person.name.trim()} owes`;
  }
  if (sum(people) > totalMinor) return 'The shares add up to more than the bill';
  for (const share of (before && splitOf(before)?.people) ?? []) {
    const paid = paidOf(share, ious);
    if (paid === 0) continue;
    const now = people.find(p => p.iou === share.iou);
    const open = ious.some(i => i.id === share.iou);
    if (!open && now?.minor !== share.minor) return `${share.name} has already paid their ${formatMoney(share.minor)}, so that share can’t change`;
    if (!now) return `${share.name} has already paid some of this. Undo that in To receive first.`;
    if (now.minor < paid) return `${now.name.trim()} has already paid ${formatMoney(paid)}, so their share can’t be less`;
  }
  return null;
}

/**
 * Stores a split on a transaction and brings its "to receive" entries in line: added for new people, changed for those already
 * there, and removed for anyone taken out. With null the bill is all yours again. Check `splitProblem` first.
 */
export function applySplit(
  transaction: TransactionRow, input: SplitInput | null, before: TransactionRow | undefined, ious: readonly IouRow[], makeId: () => string,
): { transaction: TransactionRow; ious: IouRow[] } {
  const now = transaction.updated_at;
  const added: IouRow[] = [];
  const changed = new Map<string, IouRow>();
  const people = (input?.people ?? []).map((person): SplitShare => {
    const share = { iou: person.iou ?? makeId(), name: person.name.trim(), minor: person.minor };
    const existing = ious.find(i => i.id === share.iou);
    // Someone whose entry was deleted after they paid stays in the split without getting a new one.
    if (!existing && person.iou !== null) return share;
    const row: IouRow = {
      id: share.iou, kind: 'lent', person: share.name, amount_minor: share.minor, currency: transaction.currency, account_id: transaction.account_id,
      // Says what it was for, and follows the merchant's name until someone writes their own note.
      note: !existing || existing.note === before?.merchant ? transaction.merchant : existing.note,
      opened_at: transaction.occurred_at, due_date: existing?.due_date ?? null, payments_json: existing?.payments_json ?? '[]',
      created_at: existing?.created_at ?? now, updated_at: now,
    };
    if (existing) changed.set(row.id, row); else added.push(row);
    return share;
  });
  const kept = new Set(people.map(p => p.iou));
  const gone = new Set(((before && splitOf(before)?.people) ?? []).map(p => p.iou).filter(id => !kept.has(id)));
  return {
    transaction: { ...transaction, tags_json: withSplit(transaction.tags_json, people.length ? { equal: input!.equal, people } : null) },
    ious: [...added, ...ious.filter(i => !gone.has(i.id)).map(i => changed.get(i.id) ?? i)],
  };
}

/** The bill a "to receive" entry is part of, if it came from a split. */
export function splitBill(transactions: readonly TransactionRow[], iouId: string): TransactionRow | undefined {
  return transactions.find(t => splitOf(t)?.people.some(p => p.iou === iouId));
}

/**
 * Takes a deleted "to receive" entry out of its bill, so what that person never paid is your spending again. What they did pay
 * stays theirs, which is what lets a settled entry be cleared from the list without changing your spending.
 */
export function closeShare(transactions: TransactionRow[], iou: IouRow, now: string): TransactionRow[] {
  const paid = paidMinor(iou);
  return transactions.map(t => {
    const split = splitOf(t);
    if (!split?.people.some(p => p.iou === iou.id)) return t;
    const people = split.people.flatMap(p => (p.iou !== iou.id ? [p] : paid > 0 ? [{ ...p, name: iou.person, minor: paid }] : []));
    return { ...t, tags_json: withSplit(t.tags_json, { equal: false, people }), updated_at: now };
  });
}

/** The entries that go with a transaction when it is deleted: everyone in its split who hasn't paid anything yet. */
export function unpaidShares(t: TransactionRow, ious: readonly IouRow[]): IouRow[] {
  const ids = new Set(splitOf(t)?.people.map(p => p.iou));
  return ious.filter(i => ids.has(i.id) && paidMinor(i) === 0);
}
