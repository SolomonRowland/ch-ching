// Walks every screen in demo mode at phone size and saves screenshots to tests/shots/.
// Start the server first (npm start), then: npm run test:app
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8766/';
fs.mkdirSync(__dirname + '/shots', { recursive: true });
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts|favicon/.test(m.text())) errs.push(m.text()); });
  // The walk-through runs in demo mode, even though the live config points at Supabase.
  const demo = (pg) => pg.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "window.CHCHING_CLOUD = { url: '', key: '', push: '' };" }));
  await demo(p);
  await p.goto(BASE); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForSelector('nav');
  let n = 0; const shot = async (name) => { await p.waitForTimeout(250); await p.screenshot({ path: `${__dirname}/shots/${String(++n).padStart(2, '0')}-${name}.png` }); };
  const tap = (sel) => p.click(sel);
  const expect = async (text) => { if (!(await p.content()).includes(text)) throw new Error('Expected to see: ' + text); };
  // What iOS checks before blurring the top edge: the box 4px below the top middle, walking up to the first fixed or
  // sticky box, must have a plain solid background colour that spans the screen.
  const edge = async (where) => {
    const e = await p.evaluate(() => {
      let el = document.elementFromPoint(innerWidth / 2, 4);
      while (el && el !== document.body && el !== document.documentElement) {
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        if (cs.backdropFilter && cs.backdropFilter !== 'none') return { glass: true };
        if (cs.position === 'fixed' || cs.position === 'sticky') {
          const solid = /^rgb\(/.test(cs.backgroundColor);
          return { box: el.id || el.className || el.tagName, colour: solid && r.width >= innerWidth * 0.9 && r.top <= 0 ? cs.backgroundColor : null };
        }
        el = el.parentElement;
      }
      return {};
    });
    if (e.glass || !e.colour) throw new Error('Top edge would blur on iPhone at ' + where + ': ' + JSON.stringify(e));
  };
  await expect('Add your accounts'); await expect('Nothing logged yet'); await edge('blank home'); await shot('blank-start');
  await tap('[data-a=ov][data-v=settings]'); await tap('[data-a=sampledata]'); await p.waitForSelector('nav');
  await shot('home'); await expect('left to spend this month'); await expect('statement check');
  await tap('[data-a=ov][data-v=proj]'); await expect('left over after everything'); await shot('projection');
  await tap('[data-a=projm][data-v=pace]'); await shot('projection-avg'); await tap('[data-a=close]');
  await tap('[data-a=quick]'); await p.fill('#d-amt', '42.10'); await p.fill('#d-name', 'Test store'); await tap('[data-a=saveentry]'); await expect('Test store');
  await tap('[data-a=tab][data-v=budget]'); await shot('budget');
  await tap('[data-a=cat][data-v=fun]'); await expect('This month it comes to'); await shot('formula');
  await tap('[data-a=fclear]'); await tap('[data-a=ftok][data-v="v|take"]'); await tap('[data-a=ftok][data-v="o|×"]'); await p.fill('#c-num', '3'); await tap('[data-a=fnum][data-v="%"]'); await tap('[data-a=savecat]');
  await shot('after-formula'); await tap('[data-a=rec][data-v=""]'); await shot('rec-form'); await p.fill('#r-name', 'Gym'); await p.fill('#r-amt', '40'); await tap('[data-a=saverec]'); await expect('Gym');
  // Save-up bills and pay windows.
  await expect('Saving up for bills'); await expect('Waterman city bill'); await shot('budget-saveup');
  await tap('[data-a=rec][data-v=r8]'); await expect('Save up for it'); await expect('Saved for it so far'); await shot('rec-saveup');
  await p.fill('#r-aside', '28'); await tap('[data-a=saverec]'); await expect('Setting aside $28/mo');
  await tap('[data-a=rec][data-v=r7]'); await expect('Pay window'); await expect('Earliest I can pay'); await shot('rec-paywindow'); await tap('[data-a=close]');
  await tap('[data-a=rec][data-v=""]'); await p.fill('#r-name', 'Trash pickup'); await p.fill('#r-amt', '90'); await p.selectOption('#r-every', 'quarterly');
  await tap('[data-a=rauto][data-v=me]'); await tap('[data-a=rsave]'); await expect('is about $30 a month'); await tap('[data-a=saverec]'); await expect('Trash pickup');
  // Accounts, bills to pay, moving money.
  await tap('[data-a=tab][data-v=home]'); await expect('Bills to pay'); await expect('Electric and gas'); await expect('Accounts ·');
  await p.evaluate(() => document.querySelector('main').scrollTo(0, 420)); await shot('home-bills-accounts');
  await tap('[data-a=paybill][data-v=r7]'); await expect('Mark paid'); await shot('pay-bill'); await p.fill('#d-amt', '176.40'); await tap('[data-a=saveentry]');
  if ((await p.content()).includes('data-v="r7">Pay<')) throw new Error('Paid bill still listed');
  await tap('[data-a=acct][data-v=cash]'); await expect('Balance today'); await shot('account'); await p.fill('#a-bal', '500'); await tap('[data-a=saveacct]'); await expect('$500.00');
  await tap('[data-a=move]'); await expect('Move it'); await p.fill('#d-amt', '60'); await tap('[data-a=dto][data-v=cash]'); await shot('move'); await tap('[data-a=saveentry]'); await expect('$560.00');
  await tap('[data-a=add]'); await p.fill('#d-amt', '50'); await p.fill('#d-name', 'Dinner'); await tap('[data-a=dacct][data-v=cash]'); await shot('expense-from-account'); await tap('[data-a=saveentry]'); await expect('$510.00');
  for (const tb of ['home', 'budget', 'reports', 'expenses']) { await tap(`[data-a=tab][data-v=${tb}]`); await edge(tb); }
  await tap('[data-a=add]'); await edge('add sheet'); await tap('[data-a=close]');
  await tap('[data-a=ov][data-v=settings]'); await edge('settings'); await tap('[data-a=close]');
  await tap('[data-a=tab][data-v=expenses]'); { const ok = await p.evaluate(() => { const h = document.querySelector('.hs'); return h.getBoundingClientRect().height >= 38; }); if (!ok) throw new Error('Filter chips squashed'); }
  await tap('[data-a=ov][data-v=settings]'); await tap('[data-a=sub][data-v=version]'); await expect('This phone has'); await tap('[data-a=checkupd]'); await p.waitForTimeout(400); await expect('You have the newest version'); await shot('app-version'); await tap('[data-a=close]');
  await tap('[data-a=tab][data-v=expenses]'); await shot('expenses');
  await tap('[data-a=ov][data-v=import]'); await tap('[data-a=sample]'); await expect('Match your entries'); await shot('import-review');
  await p.selectOption('select[data-c=impcat]', 'fun'); await tap('[data-a=remember]'); await tap('[data-a=impgo]'); await expect('reconciled'); await shot('import-done'); await tap('[data-a=impdone]');
  await tap('[data-a=tab][data-v=reports]'); await shot('reports');
  await tap('[data-a=plan][data-v=""]'); await p.fill('#pl-name', 'Vacation'); await p.fill('#pl-cost', '4000'); await tap('[data-a=plancalc]'); await expect('Months left'); await shot('afford'); await tap('[data-a=saveplan]'); await expect('Vacation');
  for (const per of ['week', 'quarter', 'year']) await tap(`[data-a=period][data-v=${per}]`);
  await shot('reports-year');
  await tap('[data-a=ov][data-v=search]'); await p.type('#q', 'groc'); await shot('search'); await tap('[data-a=close]');
  await tap('[data-a=ov][data-v=settings]'); await shot('settings');
  await tap('[data-a=sub][data-v=notify]'); await shot('notifications'); await tap('[data-a=sub][data-v=""]');
  await tap('[data-a=sub][data-v=accounts]'); await expect('Cash in the safe'); await shot('settings-accounts'); await tap('[data-a=sub][data-v=""]');
  await tap('[data-a=sub][data-v=household]'); await tap('[data-a=invite]'); await shot('household'); await tap('[data-a=sub][data-v=""]');
  await tap('[data-a=sub][data-v=appearance]'); await tap('[data-a=accent][data-v="2"]'); await shot('appearance');
  // Pull-down refresh, then Start blank clears everything.
  await tap('[data-a=sub][data-v=""]'); await p.evaluate(() => window.ChChing && document.querySelector('[data-a=close]').click());
  await p.evaluate(() => { const m = document.querySelector('main'); const t = (type, y) => { const e = new Event(type, { bubbles: true }); e.touches = [{ clientY: y }]; m.dispatchEvent(e); }; t('touchstart', 100); t('touchmove', 200); document.dispatchEvent(new Event('touchend')); });
  await p.waitForSelector('.toast'); await expect('Up to date');
  await tap('[data-a=ov][data-v=settings]'); await tap('[data-a=reset]'); await tap('[data-a=reset]'); await expect('Add your accounts');
  // Wide screen.
  const w = await b.newPage({ viewport: { width: 1280, height: 800 } }); w.on('pageerror', (e) => errs.push(e.message)); await demo(w);
  await w.goto(BASE); await w.waitForSelector('nav'); await w.screenshot({ path: `${__dirname}/shots/${String(++n).padStart(2, '0')}-desktop.png` });
  await b.close();
  if (errs.length) { console.error('Page errors:\n' + errs.join('\n')); process.exit(1); }
  console.log('App walk-through passed: ' + n + ' screenshots in tests/shots/');
})().catch((e) => { console.error(e); process.exit(1); });
