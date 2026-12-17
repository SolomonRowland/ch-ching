// Checks the server's notice rules by loading the generated function with stand-ins for Deno and npm imports.
import fs from 'node:fs'; import assert from 'node:assert'; import test from 'node:test';
let src = fs.readFileSync(new URL('../supabase/functions/notify/index.ts', import.meta.url), 'utf8')
  .replace(/^import .*$/gm, '').replace('// @ts-nocheck', '');
globalThis.Deno = { env: { get: () => '' }, serve: () => {} };
const tmp = new URL('./.notify-tmp.ts', import.meta.url);
fs.writeFileSync(tmp, 'const createClient = null, webpush = null;\n' + src);
const { noticesFor } = await import(tmp.href);
fs.unlinkSync(tmp);
const M = globalThis.Money;

test('notices: bill tomorrow, 80% and over, statement check, plan short', () => {
  const h = {
    gross: 0,
    categories: [{ id: 'g', name: 'Groceries', mode: 'fixed', amount: 100, warn: true }, { id: 'e', name: 'Eating out', mode: 'fixed', amount: 100, warn: true }],
    recurring: [{ id: 'ph', name: 'Phone', amt: -118, every: 'monthly', day: 2 }, { id: 'pay', name: 'Pay', amt: 1000, every: 'monthly', day: 15 }],
    entries: [{ id: 1, date: '2026-03-01', cat: 'g', amt: -85 }, { id: 2, date: '2026-03-01', cat: 'e', amt: -120 }],
    plans: [{ id: 'p', name: 'Truck', cost: 50000, by: '2026-06-01', saved: 0 }], reconciliations: []
  };
  const n = noticesFor(h, M.parse('2026-03-01'), { bills: true, over: true, reconcile: true, plans: true });
  assert.deepStrictEqual(n.map((x) => x.kind).sort(), ['bill', 'over', 'over', 'plan', 'reconcile']);
  assert.ok(n.find((x) => x.key === 'over80:g:2026-03')); assert.ok(n.find((x) => x.key === 'over:e:2026-03'));
  const none = noticesFor(Object.assign({}, h, { reconciliations: [{ month: '2026-02', status: 'done' }] }), M.parse('2026-03-01'), { bills: false, over: false, reconcile: true, plans: false });
  assert.strictEqual(none.length, 0);
});
