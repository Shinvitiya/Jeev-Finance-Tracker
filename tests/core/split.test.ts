import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { recordPayment } from '../../src/core/ious';
import { newTransactionRow } from '../../src/core/new-transaction';
import { topMerchants } from '../../src/core/spending-detail';
import { applySplit, closeShare, equalShare, ownShare, splitBill, splitInput, splitOf, splitProblem, unpaidShares, withSplit, type SplitInput } from '../../src/core/split';
import { accountChanges, monthSummary } from '../../src/core/summary';
import { transactionsCsv } from '../../src/core/transactions-csv';
import { tripOf, withTrip } from '../../src/core/trips';
import type { IouRow, TransactionRow } from '../../src/core/types';

const AT = '2026-12-05T09:00:00.000Z';
const LATER = '2026-12-06T09:00:00.000Z';
const bill = (over: Partial<TransactionRow> = {}): TransactionRow => ({
  ...newTransactionRow({ id: 't1', direction: 'expense', amountMinor: 300000, currency: 'LKR', merchant: 'Keells', accountId: 'a1', categoryId: 'dining', at: AT }), ...over,
});
const ids = () => { let n = 0; return () => `i${++n}`; };
const person = (name: string, minor: number, iou: string | null = null) => ({ iou, name, minor });
const TWO: SplitInput = { equal: true, people: [person('Nimal', 100000), person(' Kamal ', 100000)] };
const split = (input: SplitInput = TWO, row = bill()) => applySplit(row, input, undefined, [], ids());
const pay = (iou: IouRow, amountMinor: number) => recordPayment(iou, { amountMinor, accountId: null, log: false, countAsIncome: false, at: LATER }, 'p').iou;

describe('splitting a bill', () => {
  it('shares it equally with you, and leaves you the cents that don’t divide', () => {
    assert.equal(equalShare(300000, 2), 100000);
    const each = equalShare(100000, 2);
    assert.equal(each, 33333);
    assert.equal(100000 - 2 * each, 33334);
  });
  it('makes a "to receive" entry for each person', () => {
    const { transaction, ious } = split();
    assert.deepEqual(ious.map(i => [i.kind, i.person, i.amount_minor, i.account_id, i.note, i.opened_at]), [['lent', 'Nimal', 100000, 'a1', 'Keells', AT], ['lent', 'Kamal', 100000, 'a1', 'Keells', AT]]);
    assert.deepEqual(splitOf(transaction), { equal: true, people: [{ iou: 'i1', name: 'Nimal', minor: 100000 }, { iou: 'i2', name: 'Kamal', minor: 100000 }] });
    assert.equal(splitBill([transaction], 'i2')?.id, 't1');
    assert.equal(splitBill([transaction], 'other'), undefined);
  });
  it('counts only your share as spending, while the account pays all of it', () => {
    const { transaction } = split();
    assert.equal(ownShare(transaction), 100000);
    const month = monthSummary([transaction], [], new Date(AT));
    assert.equal(month.expenseMinor, 100000);
    assert.equal(month.netSpendMinor, 100000);
    assert.deepEqual(month.byCategory.map(c => c.amountMinor), [100000]);
    assert.equal(topMerchants([transaction], { start: '2026-12-01T00:00:00.000Z', end: '2027-01-01T00:00:00.000Z' })[0].amountMinor, 100000);
    assert.equal(accountChanges([transaction]).a1, -300000);
  });
  it('lets everything be owed by others', () => {
    const all: SplitInput = { equal: false, people: [person('Nimal', 300000)] };
    assert.equal(splitProblem(300000, all, undefined, []), null);
    assert.equal(ownShare(split(all).transaction), 0);
  });
  it('sits beside a trip without either losing the other', () => {
    const { transaction } = split(TWO, bill({ tags_json: withTrip('["work"]', 'Kandy') }));
    assert.equal(tripOf(transaction), 'Kandy');
    const moved = { ...transaction, tags_json: withTrip(transaction.tags_json, 'Galle') };
    assert.equal(splitOf(moved)?.people.length, 2);
    assert.equal(withSplit(moved.tags_json, null), '["work","trip:Galle"]');
  });
  it('ignores a damaged split and one on anything but an expense', () => {
    assert.equal(ownShare(bill({ tags_json: '["split:not json"]' })), 300000);
    assert.equal(ownShare(bill({ tags_json: '["split:null"]' })), 300000);
    assert.equal(ownShare(bill({ tags_json: '["split:{\\"people\\":[{\\"iou\\":\\"x\\",\\"minor\\":-5}]}"]' })), 300000);
    assert.equal(splitOf({ ...split().transaction, direction: 'refund' }), null);
  });
  it('is in the CSV as your share', () => {
    const lines = transactionsCsv([split().transaction, bill({ id: 't2', occurred_at: '2026-12-01T09:00:00.000Z' })], [], []).split('\r\n');
    assert.match(lines[1], /3000\.00,.*,1000\.00$/);
    assert.match(lines[2], /,$/);
  });
});

describe('what stops a split', () => {
  const problem = (people: SplitInput['people'], total = 300000) => splitProblem(total, { equal: false, people }, undefined, []);
  it('needs a name and an amount for everyone, within the bill', () => {
    assert.match(problem([])!, /Add who/);
    assert.match(problem([person(' ', 5)])!, /Enter who/);
    assert.match(problem([person('Nimal', 5), person('', 5)])!, /name for everyone/);
    assert.match(problem([person('Nimal', 0)])!, /how much Nimal owes/);
    assert.match(problem([person('Nimal', 200000), person('Kamal', 100001)])!, /more than the bill/);
    assert.equal(problem([person('Nimal', 200000), person('Kamal', 100000)]), null);
    assert.equal(splitProblem(300000, null, undefined, []), null);
  });
  it('keeps someone who has paid from being removed or owing less than that', () => {
    const { transaction, ious } = split();
    const paid = [pay(ious[0], 40000), ious[1]];
    assert.match(splitProblem(300000, null, transaction, paid)!, /Nimal has already paid some/);
    assert.match(splitProblem(300000, { equal: false, people: [person('Nimal', 30000, 'i1')] }, transaction, paid)!, /can’t be less/);
    assert.equal(splitProblem(300000, { equal: false, people: [person('Nimal', 40000, 'i1')] }, transaction, paid), null);
  });
});

describe('changing a split', () => {
  it('updates, adds and removes entries, and keeps payments', () => {
    const { transaction, ious } = split();
    const now = [pay(ious[0], 40000), ious[1]];
    const input: SplitInput = { equal: false, people: [person('Nimal P', 120000, 'i1'), person('Sunil', 50000)] };
    const next = applySplit({ ...transaction, merchant: 'Cargills', account_id: 'a2', updated_at: LATER }, input, transaction, now, () => 'new');
    assert.deepEqual(next.ious.map(i => [i.id, i.person, i.amount_minor, i.account_id, i.note]), [['new', 'Sunil', 50000, 'a2', 'Cargills'], ['i1', 'Nimal P', 120000, 'a2', 'Cargills']]);
    assert.equal(next.ious[1].payments_json, now[0].payments_json);
    assert.equal(ownShare(next.transaction), 130000);
  });
  it('leaves a note someone wrote, and entries from elsewhere, alone', () => {
    const { transaction, ious } = split();
    const other = { ...ious[0], id: 'other' };
    const next = applySplit({ ...transaction, merchant: 'Cargills' }, splitInput(transaction, ious), transaction, [{ ...ious[0], note: 'Pays Friday' }, ious[1], other], ids());
    assert.deepEqual(next.ious.map(i => i.note), ['Pays Friday', 'Cargills', 'Keells']);
    assert.equal(next.ious[2], other);
  });
  it('turned off makes the bill all yours again', () => {
    const { transaction, ious } = split();
    const next = applySplit(transaction, null, transaction, ious, ids());
    assert.deepEqual(next.ious, []);
    assert.equal(next.transaction.tags_json, '[]');
  });
  it('shows a name changed in To receive', () => {
    const { transaction, ious } = split();
    assert.equal(splitInput(transaction, [{ ...ious[0], person: 'Nimal Perera' }, ious[1]])?.people[0].name, 'Nimal Perera');
  });
});

describe('deleting', () => {
  it('an entry nobody paid makes that part your spending', () => {
    const { transaction, ious } = split();
    const [after] = closeShare([transaction], ious[0], LATER);
    assert.equal(ownShare(after), 200000);
    assert.equal(after.updated_at, LATER);
  });
  it('a settled entry changes nothing you spent, and its share then stays as it is', () => {
    const { transaction, ious } = split();
    const [after] = closeShare([transaction], pay(ious[0], 100000), LATER);
    assert.equal(ownShare(after), 100000);
    const left = [ious[1]];
    const input = splitInput(after, left)!;
    assert.equal(splitProblem(300000, input, after, left), null);
    assert.equal(applySplit(after, input, after, left, ids()).ious.length, 1);
    assert.match(splitProblem(300000, null, after, left)!, /already paid their/);
  });
  it('a part-paid entry leaves only what was paid as theirs', () => {
    const { transaction, ious } = split();
    assert.equal(ownShare(closeShare([transaction], pay(ious[0], 40000), LATER)[0]), 160000);
  });
  it('the bill takes only the entries nobody has paid towards', () => {
    const { transaction, ious } = split();
    assert.deepEqual(unpaidShares(transaction, [pay(ious[0], 1), ious[1], { ...ious[0], id: 'other' }]).map(i => i.id), ['i2']);
  });
});
