import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCostTemplate, costTemplateProblem, itemsSummary, itemsTotal, parseItems, rankTemplates, searchTemplates, templateTransactions, type CostTemplateInput } from '../../src/core/cost-templates';
import type { CostTemplateItem } from '../../src/core/types';

const NOW = '2026-12-01T08:00:00.000Z';
const item = (merchant: string, amount_minor: number, over: Partial<CostTemplateItem> = {}): CostTemplateItem => ({ merchant, amount_minor, category_id: null, note: null, ...over });
const gym: CostTemplateInput = { name: ' Trip to gym ', currency: 'LKR', accountId: 'cash', items: [item('Bus', 5500), item('Bus', 4500), item('Gummy bears', 10000, { category_id: 'food', note: ' ' })] };

describe('cost templates', () => {
  it('stores its expenses and reads them back', () => {
    const row = buildCostTemplate(gym, 't1', NOW);
    assert.equal(row.name, 'Trip to gym');
    const items = parseItems(row.items_json);
    assert.deepEqual(items, [item('Bus', 5500), item('Bus', 4500), item('Gummy bears', 10000, { category_id: 'food' })]);
    assert.equal(itemsTotal(items), 20000);
    assert.equal(itemsSummary(items), 'Bus, Bus, Gummy bears');
  });
  it('names an unnamed expense after the template', () => {
    const row = buildCostTemplate({ ...gym, name: 'Trip to uni', items: [item('  ', 40000)] }, 't2', NOW);
    assert.deepEqual(parseItems(row.items_json), [item('Trip to uni', 40000)]);
  });
  it('keeps when it was made on an edit', () => {
    const row = buildCostTemplate(gym, 't1', NOW);
    const edited = buildCostTemplate({ ...gym, name: 'Gym' }, 't1', '2026-12-09T00:00:00.000Z', row);
    assert.deepEqual([edited.created_at, edited.updated_at], [NOW, '2026-12-09T00:00:00.000Z']);
  });
  it('says what is wrong', () => {
    assert.equal(costTemplateProblem(gym), null);
    assert.match(costTemplateProblem({ ...gym, name: ' ' })!, /name/);
    assert.match(costTemplateProblem({ ...gym, items: [] })!, /at least one/);
    assert.match(costTemplateProblem({ ...gym, items: [item('Bus', 0)] })!, /greater than zero/);
  });
  it('drops malformed stored expenses', () => {
    assert.deepEqual(parseItems('nope'), []);
    assert.deepEqual(parseItems('{}'), []);
    assert.deepEqual(parseItems('[null, {"merchant":"Bus"}, {"merchant":"Bus","amount_minor":1.5}, {"merchant":"Bus","amount_minor":5500}]'), [item('Bus', 5500)]);
  });
  it('logs each expense as its own confirmed transaction, in order', () => {
    let n = 0;
    const rows = templateTransactions(gym.items, { currency: 'LKR', accountId: 'cash', bankName: null, at: NOW }, () => `id${n++}`);
    assert.deepEqual(rows.map(r => [r.id, r.merchant, r.amount_minor, r.direction, r.review_status, r.account_id]), [
      ['id0', 'Bus', 5500, 'expense', 'confirmed', 'cash'], ['id1', 'Bus', 4500, 'expense', 'confirmed', 'cash'], ['id2', 'Gummy bears', 10000, 'expense', 'confirmed', 'cash'],
    ]);
    assert.ok(rows[0].occurred_at < rows[1].occurred_at && rows[1].occurred_at < rows[2].occurred_at);
  });
});

describe('choosing a template', () => {
  const make = (name: string, ...items: CostTemplateItem[]) => buildCostTemplate({ name, currency: 'LKR', accountId: null, items }, name, NOW);
  const gymDay = make('Gym', item('Bus', 5500), item('Gummy bears', 10000, { note: 'Sour ones' }));
  const work = make('Work', item('Bus', 6000), item('Lunch', 90000));
  const barber = make('Barber', item('Salon', 200000));
  const airport = make('Airport', item('Uber', 500000));
  const on = (day: number, ...names: string[]) => templateTransactions(names.map(name => item(name, 100)), { currency: 'LKR', accountId: null, bankName: null, at: new Date(2026, 11, day, 9).toISOString() }, i => `${day}-${i}`);

  it('puts the most used first, then the latest used, then by name', () => {
    const past = [...on(1, 'bus ', 'Lunch'), ...on(2, 'Bus', 'Lunch'), ...on(3, 'Salon'), ...on(4, 'Bus', 'Gummy bears')];
    assert.deepEqual(rankTemplates([airport, barber, gymDay, work], past).map(t => t.name), ['Work', 'Gym', 'Barber', 'Airport']);
    assert.deepEqual(rankTemplates([work, barber, airport], []).map(t => t.name), ['Airport', 'Barber', 'Work']);
  });

  it('needs everything in a template on the same day to count as a use', () => {
    assert.deepEqual(rankTemplates([work, barber], [...on(1, 'Bus'), ...on(2, 'Lunch'), ...on(3, 'Salon')]).map(t => t.name), ['Barber', 'Work']);
  });

  it('finds them by name, expense or note, whatever the word order', () => {
    const find = (text: string) => searchTemplates([gymDay, work, barber], text).map(t => t.name);
    assert.deepEqual([find(' BUS '), find('sour gym'), find('salon'), find('taxi'), find('')], [['Gym', 'Work'], ['Gym'], ['Barber'], [], ['Gym', 'Work', 'Barber']]);
  });
});
