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

test('every 3 and 6 months count from the first date', () => {
  const city = { amt: -75, every: 'quarterly', day: 31, start: '2026-01-31' };
  assert.deepStrictEqual(M.occurrences(city, d('2026-01-01'), d('2026-12-31')).map(M.ymd), ['2026-01-31', '2026-04-30', '2026-07-31', '2026-10-31']);
  assert.deepStrictEqual(M.occurrences({ amt: -1, every: 'semiannual', day: 5, start: '2026-03-05' }, d('2026-01-01'), d('2027-12-31')).map(M.ymd), ['2026-03-05', '2026-09-05', '2027-03-05', '2027-09-05']);
  assert.strictEqual(M.round2(M.monthlyAmount(city)), -25);
});

test('account balances follow entries and moves', () => {
  const h = {
    accounts: [{ id: 'chk', opening: 2000 }, { id: 'cash', opening: 100 }],
    entries: [
      { id: 1, date: '2026-03-06', cat: 'inc', amt: 1300, acct: 'chk' },
      { id: 2, date: '2026-03-06', cat: 'eat', amt: -50, acct: 'chk' },
      { id: 3, date: '2026-03-07', cat: 'xfer', amt: -200, acct: 'chk', to: 'cash' },
      { id: 4, date: '2026-03-08', cat: 'eat', amt: -20, acct: 'cash' },
      { id: 5, date: '2026-03-08', cat: 'eat', amt: -9 }
    ]
  };
  assert.deepStrictEqual(M.balances(h), { chk: 3050, cash: 280 });
  assert.strictEqual(M.openingFor(h, 'cash', 500), 320, 'typing a balance today back-solves the opening amount');
  assert.deepStrictEqual(M.spentBy(h.entries, 2026, 2), { eat: 79 }, 'a move is not spending');
});

test('paychecks log themselves once, into their account', () => {
  const h = { entries: [], recurring: [{ id: 'trc', name: 'TRC paycheck', amt: 1300, every: 'weekly', start: '2026-03-06', post_from: '2026-03-06', acct: 'chk' }] };
  const first = M.autoPost(h, d('2026-03-14'));
  assert.deepStrictEqual(first.map((e) => e.id), ['r:trc:2026-03-06', 'r:trc:2026-03-13']);
  assert.strictEqual(first[0].acct, 'chk'); assert.strictEqual(first[0].cat, 'inc');
  h.entries = first;
  assert.strictEqual(M.autoPost(h, d('2026-03-14')).length, 0, 'never twice');
  h.recurring[0].last_posted = '2026-03-13'; h.entries = [];
  assert.strictEqual(M.autoPost(h, d('2026-03-14')).length, 0, 'a deleted one stays deleted');
});

test('bill window: earliest, reminder, due, late fees', () => {
  const util = { id: 'u', name: 'Utility', amt: -180, every: 'monthly', day: 28, auto: false, post_from: '2026-01-01', open_before: 26, remind_before: 10, fee_after: 5 };
  const h = { entries: [], recurring: [util], categories: [], plans: [], reconciliations: [] };
  let b = M.nextDue(util, h.entries, d('2026-01-01'));
  assert.strictEqual(M.ymd(b.due), '2026-01-28'); assert.strictEqual(M.ymd(b.open), '2026-01-02'); assert.strictEqual(M.ymd(b.remind), '2026-01-18'); assert.strictEqual(M.ymd(b.fee), '2026-02-02');
  assert.strictEqual(b.status, 'upcoming');
  assert.strictEqual(M.nextDue(util, [], d('2026-01-05')).status, 'open');
  assert.strictEqual(M.nextDue(util, [], d('2026-01-30')).status, 'overdue');
  assert.strictEqual(M.nextDue(util, [], d('2026-02-02')).status, 'late');
  assert.strictEqual(M.billsToPay(h, d('2026-01-05')).length, 1);
  const paid = [{ id: 'r:u:2026-01-28', date: '2026-01-20', amt: -176 }];
  assert.strictEqual(M.ymd(M.nextDue(util, paid, d('2026-01-30')).due), '2026-02-28', 'paid moves to next month');
  const n = (day) => M.notices(h, d(day), { bills: true }).map((x) => x.key);
  assert.deepStrictEqual(n('2026-01-18'), ['remind:u:2026-01-28']);
  assert.deepStrictEqual(n('2026-01-02'), ['open:u:2026-01-28']);
  assert.deepStrictEqual(n('2026-01-27'), ['bill:u:2026-01-28']);
  assert.deepStrictEqual(n('2026-02-01'), ['fee:u:2026-01-28']);
});

test('save-up bill: set aside monthly, pay from the fund, not the budget', () => {
  const city = { id: 'w', name: 'Waterman city bill', amt: -80, every: 'quarterly', day: 31, start: '2026-01-31', save_up: true, set_aside: 25, fund_saved: 0, fund_as_of: '2026-01-31', cat: 'util' };
  let f = M.fund(city, [], d('2026-04-15'));
  assert.strictEqual(f.saved, 75, 'Feb, Mar and Apr set-asides');
  assert.strictEqual(M.ymd(f.due), '2026-04-30'); assert.strictEqual(f.short, 5); assert.strictEqual(f.even, 27);
  const paid = [{ id: 'r:w:2026-04-30', date: '2026-04-30', cat: 'util', amt: -82, fund: 'w' }];
  f = M.fund(city, paid, d('2026-05-02'));
  assert.strictEqual(f.saved, 18, '75 + May 25 - 82'); assert.strictEqual(f.suggest, 31, '(80 - 18) over Jun and Jul');
  assert.deepStrictEqual(M.spentBy(paid, 2026, 3), {}, 'paid from savings, so not counted against April');
  const h = { recurring: [city, { id: 'p', amt: 4000, every: 'monthly', day: 1 }], categories: [], entries: [] };
  assert.strictEqual(M.project(h, d('2026-04-15'), 'avg3', 1).spend, 25, 'projection counts the set-aside, not the bill');
  assert.strictEqual(M.context(h, null, d('2026-04-15')).bills, 25);
});

test('saving up for Christmas: set aside monthly, spend from what is saved', () => {
  const xmas = { id: 'x', name: 'Christmas', mode: 'save', goal: 1200, amount: 100, every: 'yearly', due: '2026-12-25', saved: 300, saved_as_of: '2026-03-10' };
  // Apr 1 .. Jun 1 = 3 set-asides; nothing spent yet.
  let f = M.catFund(xmas, [], d('2026-06-15'));
  assert.strictEqual(f.saved, 600);
  assert.strictEqual(f.monthsLeft, 6, 'Jul 1 .. Dec 1');
  assert.strictEqual(f.willHave, 1200); assert.strictEqual(f.short, 0);
  assert.strictEqual(f.suggest, 100);
  // Spending in December comes out of the fund, not December's budget.
  const gifts = [{ id: 'g', date: '2026-12-20', cat: 'x', amt: -700 }, { id: 'f', date: '2026-12-05', cat: 'food', amt: -50 }];
  f = M.catFund(xmas, gifts, d('2026-12-21'));
  assert.strictEqual(f.saved, 1200 - 700);
  const h = { categories: [xmas, { id: 'food', name: 'Food', mode: 'fixed', amount: 400 }], entries: gifts, recurring: [] };
  const s = M.monthSummary(h, d('2026-12-21'));
  const c = s.cats.find((x) => x.cat.id === 'x');
  assert.strictEqual(c.spent, 100, 'December uses only its $100 set-aside'); assert.strictEqual(c.actual, 700); assert.strictEqual(c.over, false);
  assert.strictEqual(s.spent, 150, 'food 50 + Christmas set-aside 100');
  // After Christmas the date rolls to next year.
  assert.strictEqual(M.ymd(M.catDue(xmas, d('2026-12-26'))), '2027-12-25');
  // Behind: suggest what covers it.
  const late = Object.assign({}, xmas, { saved: 0, saved_as_of: '2026-09-15', amount: 50 });
  f = M.catFund(late, [], d('2026-09-15'));
  assert.strictEqual(f.monthsLeft, 3); assert.strictEqual(f.willHave, 150); assert.strictEqual(f.short, 1050); assert.strictEqual(f.suggest, 400);
  // No date: spread evenly over the cycle.
  assert.strictEqual(M.catFund({ id: 'b', goal: 300, every: 'yearly' }, [], d('2026-01-10')).suggest, 25);
});
