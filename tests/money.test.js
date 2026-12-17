// Money math tests. Run: npm test
const test = require('node:test'), assert = require('node:assert');
const M = require('../js/money.js');
const d = (s) => M.parse(s);

const household = () => ({
  gross: 7400,
  categories: [
    { id: 'groc', name: 'Groceries', mode: 'formula', f: [['v', 'take'], ['o', '×'], ['n', 12, '%']] },
    { id: 'fun', name: 'Fun', mode: 'formula', f: [['o', '('], ['v', 'take'], ['o', '−'], ['v', 'bills'], ['o', ')'], ['o', '×'], ['n', 5, '%']] },
    { id: 'mort', name: 'Mortgage', mode: 'fixed', amount: 1450 }
  ],
  recurring: [
    { id: 'p', name: 'Pay', amt: 2000, every: 'biweekly', start: '2026-01-02' },
    { id: 'm', name: 'Mortgage', amt: -1450, every: 'monthly', day: 1, cat: 'mort' }
  ],
  entries: [
    { id: 'a', date: '2026-03-01', cat: 'mort', amt: -1450 }, { id: 'b', date: '2026-03-10', cat: 'groc', amt: -300 },
    { id: 'c', date: '2026-03-06', cat: 'inc', amt: 2000 }, { id: 'e', date: '2026-02-10', cat: 'groc', amt: -600 }
  ],
  plans: [], reconciliations: []
});

test('formulas use household values and stay safe', () => {
  const ctx = { take: 5000, bills: 1500, gross: 7000, last: 0, avg3: 0 };
  assert.strictEqual(M.evalFormula([['v', 'take'], ['o', '×'], ['n', 12, '%']], ctx), 600);
  assert.strictEqual(M.evalFormula([['o', '('], ['v', 'take'], ['o', '−'], ['v', 'bills'], ['o', ')'], ['o', '×'], ['n', 5, '%']], ctx), 175);
  assert.strictEqual(M.evalFormula([['v', 'take'], ['o', '×']], ctx), null, 'unfinished formula');
  assert.strictEqual(M.evalFormula([['o', 'alert(1)']], ctx), null, 'unknown operator is refused');
  assert.strictEqual(M.evalFormula([['n', 50, '$'], ['o', '×'], ['n', 6, '$']], ctx), 300);
});

test('recurring dates land where they should', () => {
  const two = M.occurrences({ amt: 1, every: 'biweekly', start: '2026-01-02' }, d('2026-03-01'), d('2026-03-31'));
  assert.deepStrictEqual(two.map(M.ymd), ['2026-03-13', '2026-03-27']);
  assert.deepStrictEqual(M.occurrences({ amt: 1, every: 'semimonthly' }, d('2026-02-01'), d('2026-02-28')).map(M.ymd), ['2026-02-15', '2026-02-28']);
  assert.deepStrictEqual(M.occurrences({ amt: 1, every: 'monthly', day: 31 }, d('2026-04-01'), d('2026-04-30')).map(M.ymd), ['2026-04-30']);
  assert.strictEqual(M.ymd(M.nextDate({ amt: 1, every: 'monthly', day: 1 }, d('2026-03-17'))), '2026-04-01');
});

test('month summary adds up', () => {
  const s = M.monthSummary(household(), d('2026-03-15'));
  const take = 2000 * 26 / 12;
  assert.strictEqual(s.cats[0].budget, Math.round(take * 0.12 * 100) / 100);
  assert.strictEqual(s.cats[0].spent, 300);
  assert.strictEqual(s.spent, 1750);
  assert.strictEqual(s.income, 2000);
  assert.ok(Math.abs(s.planned - s.cats.reduce((a, c) => a + c.budget, 0)) < 0.01);
});

test('projection counts recurring exactly and paces the rest', () => {
  const p = M.project(household(), d('2026-03-15'), 'pace', 1);
  assert.strictEqual(p.month.getMonth(), 3, 'April');
  assert.strictEqual(p.income, 4000, 'two paychecks in April');
  const mort = p.cats.find((c) => c.cat.id === 'mort');
  assert.strictEqual(mort.projected, 1450, 'mortgage counted once, not paced');
  const groc = p.cats.find((c) => c.cat.id === 'groc');
  assert.ok(groc.projected > 550 && groc.projected < 650, 'groceries at this month\u2019s pace: ' + groc.projected);
  assert.strictEqual(p.net, Math.round((p.income - p.spend) * 100) / 100);
});

test('afford: saved + surplus × months vs cost', () => {
  const h = household();
  const a = M.afford(h, { cost: 3000, by: '2026-09-15', saved: 500 }, d('2026-03-15'));
  assert.strictEqual(a.months, 6);
  assert.strictEqual(a.willHave, Math.round((500 + a.surplus * 6) * 100) / 100);
  assert.strictEqual(a.ok, a.willHave >= 3000);
  assert.strictEqual(a.perMonth, Math.round(2500 / 6 * 100) / 100);
  const big = M.afford(h, { cost: 1e6, by: '2026-05-01', saved: 0 }, d('2026-03-15'));
  assert.strictEqual(big.ok, false); assert.ok(big.short > 0);
});

test('bank CSV: amount column, debit/credit columns, quotes and parentheses', () => {
  const a = M.parseCSV('Account summary\nDate,Description,Amount\n03/02/2026,"GROCERY, INC",-86.41\n03/05/2026,PAYROLL,"2,140.00"\n');
  assert.deepStrictEqual(a, [{ date: '2026-03-02', name: 'GROCERY, INC', amt: -86.41 }, { date: '2026-03-05', name: 'PAYROLL', amt: 2140 }]);
  const b = M.parseCSV('Posted Date,Memo,Debit,Credit\n2026-03-04,FUEL,51.03,\n2026-03-05,DEPOSIT,,780\n2026-03-06,FEE,(2.00),\n');
  assert.deepStrictEqual(b.map((r) => r.amt), [-51.03, 780, -2]);
  assert.strictEqual(M.parseCSV('nothing useful here'), null);
});

test('reconcile matches within 3 days, once each, and applies rules', () => {
  const entries = [{ id: 'x', date: '2026-03-02', amt: -86.41, name: 'Groceries' }];
  const rows = [{ date: '2026-03-04', name: 'GROCERY 0442', amt: -86.41 }, { date: '2026-03-04', name: 'GROCERY 0442', amt: -86.41 }, { date: '2026-03-05', name: 'FUEL STOP #12', amt: -50 }, { date: '2026-03-05', name: 'CHECK 1043', amt: -200 }];
  const r = M.reconcile(rows, entries, [{ match: 'fuel stop', cat: 'gas' }]);
  assert.deepStrictEqual(r.map((x) => x.status), ['match', 'review', 'new', 'review']);
  assert.strictEqual(r[2].cat, 'gas');
});

test('reports total the period', () => {
  const r = M.report(household(), d('2026-03-15'), 'quarter');
  assert.deepStrictEqual(r.bars.map((b) => b[1]), [0, 600, 1750]);
  assert.strictEqual(r.spent, 2350); assert.strictEqual(r.income, 2000);
});
