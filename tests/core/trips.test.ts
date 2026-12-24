import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { transactionsCsv } from '../../src/core/transactions-csv';
import { cleanTripName, listTrips, renameTrip, setTrip, tripCandidates, tripOf, tripTransactions, withTrip } from '../../src/core/trips';
import type { TransactionRow } from '../../src/core/types';

const NOW = '2026-12-25T10:00:00.000Z';
let n = 0;
const tx = (day: number, over: Partial<TransactionRow> & { trip?: string } = {}): TransactionRow => {
  const { trip, ...rest } = over;
  const at = new Date(2026, 11, day, 12, n).toISOString();
  return {
    id: `t${n++}`, account_id: null, amount_minor: 1000, currency: 'LKR', direction: 'expense', merchant: 'Keells', description: null,
    category_id: 'groceries', occurred_at: at, created_at: at, updated_at: at, source: 'manual', fingerprint: null, external_reference: null,
    review_status: 'confirmed', notes: null, tags_json: trip ? withTrip('[]', trip) : '[]', linked_transfer_id: null, transfer_account_id: null,
    recurring_id: null, bank_name: null, ...rest,
  };
};

describe('the trip on a transaction', () => {
  it('is stored next to other tags, which are kept', () => {
    const tagged = withTrip('["work"]', '  Kandy   trip ');
    assert.equal(tagged, '["work","trip:Kandy trip"]');
    assert.equal(tripOf({ tags_json: tagged }), 'Kandy trip');
    assert.equal(withTrip(tagged, 'Galle'), '["work","trip:Galle"]');
    assert.equal(withTrip(tagged, null), '["work"]');
  });

  it('is none for plain tags, an empty name or unreadable text', () => {
    for (const tags_json of ['[]', '["work"]', '["trip:  "]', '{"a":1}', 'not json', '', 'null', '[1,null]']) assert.equal(tripOf({ tags_json }), null);
    assert.equal(withTrip('not json', 'Galle'), '["trip:Galle"]');
    assert.equal(withTrip('[]', '   '), '[]');
  });

  it('is cut to a sensible length without splitting an emoji', () => {
    const name = cleanTripName('🏝'.repeat(60));
    assert.equal(name, '🏝'.repeat(40));
  });
});

describe('changing trips', () => {
  it('adds only the chosen transactions, joins the spelling already used and marks only what changed', () => {
    const rows = [tx(1, { id: 'a', trip: 'Kandy Trip' }), tx(2, { id: 'b' }), tx(3, { id: 'c' }), tx(4, { id: 'd', trip: 'Galle' })];
    const next = setTrip(rows, ['a', 'b', 'd'], 'kandy  trip', NOW);
    assert.deepEqual(next.map(tripOf), ['Kandy Trip', 'Kandy Trip', null, 'Kandy Trip']);
    assert.equal(next[0], rows[0]);
    assert.equal(next[2], rows[2]);
    assert.equal(next[1].updated_at, NOW);
  });

  it('takes the name off without deleting anything', () => {
    const rows = [tx(1, { id: 'a', trip: 'Galle' }), tx(2, { id: 'b' })];
    const next = setTrip(rows, ['a'], null, NOW);
    assert.equal(next.length, 2);
    assert.deepEqual(next.map(tripOf), [null, null]);
    assert.equal(setTrip(rows, ['b'], '  ', NOW), rows);
  });

  it('renames, including only the capitals, and joins another trip of that name', () => {
    const rows = [tx(1, { trip: 'kandy' }), tx(2, { trip: 'Galle' }), tx(3)];
    assert.deepEqual(renameTrip(rows, 'Kandy', 'Kandy', NOW).map(tripOf), ['Kandy', 'Galle', null]);
    assert.deepEqual(renameTrip(rows, 'kandy', 'GALLE', NOW).map(tripOf), ['Galle', 'Galle', null]);
    assert.equal(renameTrip(rows, 'kandy', ' ', NOW), rows);
  });
});

describe('trip totals', () => {
  const rows = [
    tx(10, { id: 'hotel', trip: 'Kandy', amount_minor: 9000, category_id: 'travel' }), tx(12, { id: 'food', trip: 'kandy', amount_minor: 3000 }),
    tx(12, { id: 'back', trip: 'Kandy', amount_minor: 1000, direction: 'refund', category_id: 'travel' }),
    tx(11, { id: 'usd', trip: 'Kandy', currency: 'USD' }), tx(11, { id: 'review', trip: 'Kandy', review_status: 'needs_review' }),
    tx(20, { id: 'gift', trip: 'Wedding', category_id: null, amount_minor: 500 }), tx(11, { id: 'none' }),
  ];

  it('counts confirmed rupee spending less refunds, and says what is left out', () => {
    const [wedding, kandy] = listTrips(rows);
    assert.equal(wedding.name, 'Wedding');
    assert.equal(wedding.days, 1);
    assert.deepEqual([kandy.start, kandy.end, kandy.days, kandy.count], ['2026-12-10', '2026-12-12', 3, 5]);
    assert.deepEqual([kandy.totalMinor, kandy.foreign, kandy.toReview], [11000, 1, 1]);
    assert.deepEqual(kandy.byCategory, [{ categoryId: 'travel', amountMinor: 8000 }, { categoryId: 'groceries', amountMinor: 3000 }]);
    assert.equal(tripTransactions(rows, 'KANDY').length, 5);
  });

  it('is empty without trips', () => assert.deepEqual(listTrips([tx(1)]), []));
});

describe('adding by date', () => {
  it('offers spending on those days, ticking what is not already elsewhere or a subscription', () => {
    const rows = [
      tx(9, { id: 'before' }), tx(10, { id: 'first' }), tx(12, { id: 'last' }), tx(13, { id: 'after' }), tx(11, { id: 'here', trip: 'Kandy' }),
      tx(11, { id: 'other', trip: 'Galle' }), tx(11, { id: 'bill', recurring_id: 'b1' }), tx(11, { id: 'salary', direction: 'income' }),
      tx(11, { id: 'review', review_status: 'needs_review' }),
    ];
    const found = tripCandidates(rows, 'kandy', '2026-12-10', '2026-12-12');
    assert.deepEqual(found.map(c => [c.transaction.id, c.suggested]), [['last', true], ['review', true], ['bill', false], ['other', false], ['first', true]]);
    assert.equal(found[3].otherTrip, 'Galle');
  });
});

it('names the trip in the CSV, with a formula made harmless', () => {
  const csv = transactionsCsv([tx(1, { trip: '=Kandy' })], [], []);
  assert.match(csv, /,Note,Trip,Your share\r\n/);
  assert.match(csv, /,'=Kandy,\r\n$/);
});
