import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildIou, iouAccountEvents, iouProblem, isSettled, outstandingByCurrency, outstandingMinor, paidMinor, parsePayments, recordPayment, removePayment, type IouInput } from '../../src/core/ious';
import type { AccountRow, IouRow, TransactionRow } from '../../src/core/types';
import { accountDisplays } from '../../src/lib/balances';

const T0 = '2026-12-01T09:00:00.000Z';
const T1 = '2026-12-05T09:00:00.000Z';
const iou = (over: Partial<IouRow> = {}): IouRow => ({
  id: 'i1', kind: 'lent', person: 'Kasun', amount_minor: 500000, currency: 'LKR', account_id: 'a1', note: null, opened_at: T0,
  due_date: null, payments_json: '[]', created_at: T0, updated_at: T0, ...over,
});
const pay = (amountMinor: number, over: Partial<{ accountId: string | null; countAsIncome: boolean }> = {}) =>
  ({ amountMinor, accountId: 'a1', countAsIncome: false, at: T1, ...over });

describe('payments', () => {
  it('track what is paid and what is outstanding, and settle when nothing is left', () => {
    const first = recordPayment(iou(), pay(200000), 't1').iou;
    assert.equal(paidMinor(first), 200000);
    assert.equal(outstandingMinor(first), 300000);
    assert.equal(isSettled(first), false);
    const second = recordPayment(first, pay(300000), 't2').iou;
    assert.equal(isSettled(second), true);
  });
  it('refuses a payment of nothing or more than is outstanding', () => {
    assert.throws(() => recordPayment(iou(), pay(0), 't'));
    assert.throws(() => recordPayment(iou(), pay(500001), 't'));
  });
  it('can be taken back off', () => {
    const paid = recordPayment(iou(), pay(500000), 't1').iou;
    const { iou: undone } = removePayment(paid, 0, T1);
    assert.equal(outstandingMinor(undone), 500000);
  });
  it('ignores a damaged payments column instead of crashing', () => {
    assert.deepEqual(parsePayments('not json'), []);
    assert.deepEqual(parsePayments('{"a":1}'), []);
    assert.equal(outstandingMinor(iou({ payments_json: '[{"x":1}]' })), 500000);
  });
});

describe('income', () => {
  it('is only added when a "to receive" payment is explicitly counted as income', () => {
    const plain = recordPayment(iou(), pay(500000), 't1');
    assert.equal(plain.transaction, null);
    const counted = recordPayment(iou(), pay(500000, { countAsIncome: true }), 't1');
    assert.equal(counted.transaction?.direction, 'income');
    assert.equal(counted.transaction?.merchant, 'Kasun');
    assert.equal(counted.transaction?.amount_minor, 500000);
    assert.equal(parsePayments(counted.iou.payments_json)[0].transaction_id, 't1');
  });
  it('is never added when paying back what you borrowed', () => {
    const repaid = recordPayment(iou({ kind: 'borrowed' }), pay(1000, { countAsIncome: true }), 't1');
    assert.equal(repaid.transaction, null);
  });
  it('hands back the transaction to delete when a counted payment is taken back off', () => {
    const counted = recordPayment(iou(), pay(1000, { countAsIncome: true }), 't9').iou;
    assert.equal(removePayment(counted, 0, T1).transactionId, 't9');
  });
});

describe('iouAccountEvents', () => {
  it('lending takes money out of the account, and a payment puts it back', () => {
    const paid = recordPayment(iou(), pay(200000, { accountId: 'a2' }), 't1').iou;
    assert.deepEqual(iouAccountEvents([paid]).map(e => [e.accountId, e.deltaMinor]), [['a1', -500000], ['a2', 200000]]);
  });
  it('borrowing puts money into the account, and paying back takes it out', () => {
    const repaid = recordPayment(iou({ kind: 'borrowed' }), pay(100000), 't1').iou;
    assert.deepEqual(iouAccountEvents([repaid]).map(e => e.deltaMinor), [500000, -100000]);
  });
  it('has no effect for money that never touched an account, such as an unpaid client invoice', () => {
    assert.deepEqual(iouAccountEvents([iou({ account_id: null })]), []);
  });
  it('leaves out a payment counted as income, since its transaction moves the balance', () => {
    const counted = recordPayment(iou({ account_id: null }), pay(1000, { countAsIncome: true }), 't1').iou;
    assert.deepEqual(iouAccountEvents([counted]), []);
  });
});

describe('outstandingByCurrency', () => {
  it('adds up only what is still open, per currency and kind', () => {
    const list = [iou(), iou({ id: 'i2', amount_minor: 100, currency: 'USD' }), iou({ id: 'i3', kind: 'borrowed', amount_minor: 7 }),
      recordPayment(iou({ id: 'i4' }), pay(500000), 't').iou];
    assert.deepEqual(outstandingByCurrency(list, 'lent'), { LKR: 500000, USD: 100 });
    assert.deepEqual(outstandingByCurrency(list, 'borrowed'), { LKR: 7 });
  });
});

describe('account balances', () => {
  const account = { id: 'a1', type: 'savings', currency: 'LKR', starting_balance_minor: 1000000, last_reported_balance_minor: null, balance_as_of: null, created_at: T0, updated_at: T0 } as AccountRow;
  const tx = [] as TransactionRow[];
  it('go down by what was lent and recover as it is paid back', () => {
    const lent = iou();
    assert.equal(accountDisplays([account], tx, [lent])[0].amountMinor, 500000);
    const part = recordPayment(lent, pay(200000), 't1').iou;
    assert.equal(accountDisplays([account], tx, [part])[0].amountMinor, 700000);
  });
  it('ignore lending that happened before a balance the bank reported', () => {
    const reported = { ...account, last_reported_balance_minor: 800000, balance_as_of: '2026-12-02T00:00:00.000Z' } as AccountRow;
    assert.equal(accountDisplays([reported], tx, [iou()])[0].amountMinor, 800000);
    const later = iou({ opened_at: '2026-12-03T00:00:00.000Z' });
    assert.equal(accountDisplays([reported], tx, [later])[0].amountMinor, 300000);
  });
  it('skip an IOU in a different currency from the account', () => {
    assert.equal(accountDisplays([account], tx, [iou({ currency: 'USD' })])[0].amountMinor, 1000000);
  });
});

describe('buildIou and iouProblem', () => {
  const input: IouInput = { kind: 'lent', person: ' Nimal ', amountMinor: 2500000, currency: 'LKR', accountId: null, note: '', dueDate: '2026-12-31' };
  it('trims text and keeps payments and the opening time when editing', () => {
    const made = buildIou(input, 'x', T1);
    assert.equal(made.person, 'Nimal');
    assert.equal(made.note, null);
    assert.equal(made.payments_json, '[]');
    const edited = buildIou(input, 'i1', '2027-01-01T00:00:00.000Z', iou({ payments_json: '[{"amount_minor":1,"at":"x","account_id":null,"transaction_id":null}]' }));
    assert.equal(edited.opened_at, T0);
    assert.ok(edited.payments_json.includes('"amount_minor":1'));
  });
  it('rejects bad details', () => {
    assert.ok(iouProblem({ ...input, person: ' ' }));
    assert.ok(iouProblem({ ...input, amountMinor: 0 }));
    assert.ok(iouProblem({ ...input, amountMinor: 100 }, 200));
    assert.ok(iouProblem({ ...input, dueDate: '2026-02-30' }));
    assert.equal(iouProblem(input), null);
    assert.equal(iouProblem({ ...input, dueDate: null }), null);
  });
});
