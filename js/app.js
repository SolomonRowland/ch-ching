// Ch-Ching screens and taps. Draws the current screen from H (the household's data) and UI (what's on screen).
(function () {
  'use strict';
  var APP_VERSION = '1.4.0';
  var POLICY_VERSION = '1.0'; // matches privacy.html and current_policy_version() in supabase/schema.sql
  var CONTACT = 'chching@roveloper.com';
  var WHATS_NEW = [
    ['1.4.0', ['A Privacy Policy, and a checkbox to agree to it when you create an account. If the policy changes, you are asked again', 'Settings > Privacy And Your Data: read the policy, see when you agreed, and download all your data', 'If a change ever fails to save, a card tells you and lets you try again, instead of it quietly disappearing', 'Leave the household, or delete it and everything in it. When the last person deletes their account, the household goes too', 'Forms take keyboard and screen reader focus when they open']],
    ['1.3.1', ['Updates install themselves when you open the app. No need to pull down or tap Update']],
    ['1.3.0', ['Saving up for Christmas, birthdays and anything that isn\u2019t monthly: set what it costs, how often and the next date, and Ch-Ching works out how much to set aside each month', 'Spending on it comes out of what you saved, so the big month isn\u2019t a shock', 'Budget > Saving Up shows how far along each one is, with a heads-up if you\u2019re falling short']],
    ['1.2.3', ['Sharp Ch-Ching logo on iPhone', 'Simpler sign-in page: email and password only', 'Date and drop-down fields on iPhone stay in their own space instead of running over the field beside them', 'Logo, search and gear sit a little lower, below the iPhone\u2019s blur at the top']],
    ['1.2.2', ['Accounts are on: sign in, share with your household, and get notifications']],
    ['1.2.1', ['Top bar and tabs stay still and solid. Only the middle scrolls, with a bounce at the top and bottom', 'Every form has a close X at the top right and Save at the bottom', 'Headings capitalized and spacing evened out on every page', 'Fixed filter chips getting cut off and the import Done button', 'New Settings > App Version page: check for updates and update with one tap']],
    ['1.2.0', ['Starts blank, ready for your own numbers', 'Pull down on any tab to check for an update and refresh']],
    ['1.1.1', ['Sharper top bar on iPhone']],
    ['1.1.0', ['Accounts: checking, savings, investments and cash, each with its own balance', 'Expenses come out of an account and income goes into one', 'Paychecks and auto-pay bills log themselves on their dates', 'Bills you pay yourself: earliest pay date, due date, late fee date and your own reminder', 'Save up for bills every 3 or 6 months: set a little aside each month', 'Move money between accounts']],
    ['1.0.0', ['Shared household budget with your own sign-ins', 'Category budgets with formulas', 'Statement import that matches what you logged', 'Next-month projection and "Can we afford it?" plans', 'Notifications with a number on the app icon']]
  ];
  var M$ = window.Money, Cloud = window.Cloud;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function (p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var today = function () { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  var money = function (n, cents) { n = +n || 0; return (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 }); };
  var sgn = function (n, cents) { return (n > 0 ? '+' : '') + money(n, cents !== false); };
  var whole = function (n) { return money(Math.round(n)); };
  var num = function (s) { return parseFloat(String(s == null ? '' : s).replace(/[$,\s]/g, '')); };

  // ---------- icons ----------
  var P = {
    home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', budget: 'M12 3a9 9 0 1 0 9 9h-9z M15 2.6A9 9 0 0 1 21.4 9H15z',
    exp: 'M6 2.5h12v19l-3-2-3 2-3-2-3 2z M9 7.5h6 M9 11.5h6 M9 15.5h4', rep: 'M3 20.5h18 M6.5 17v-5 M11.5 17V6 M16.5 17V9.5',
    search: 'M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14z M20 20l-4-4',
    gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
    plus: 'M12 5v14 M5 12h14', x: 'M6 6l12 12 M18 6 6 18', chev: 'M9 6l6 6-6 6', left: 'M15 6l-6 6 6 6', check: 'M5 12.5l4.5 4.5L19 7',
    repeat: 'M17 2l4 4-4 4 M3 11V9a3 3 0 0 1 3-3h15 M7 22l-4-4 4-4 M21 13v2a3 3 0 0 1-3 3H3', up: 'M12 16V4 M7 9l5-5 5 5 M4 20h16', down: 'M12 4v12 M7 11l5 5 5-5 M4 20h16',
    user: 'M12 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8z M4 21a8 8 0 0 1 16 0', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8a4 4 0 1 0 0 8z M22 21v-2a4 4 0 0 0-3-3.9 M16 3.1a4 4 0 0 1 0 7.8',
    lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4', tag: 'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z M7 7h.01',
    bank: 'M3 10h18 M5 10v8 M9.5 10v8 M14.5 10v8 M19 10v8 M3 21h18 M12 3l9 5H3z', brush: 'M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.5-1.6 0-1-.8-1.4-.8-2.3 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z M7.5 11.5h.01 M10 7.5h.01 M15 7.5h.01',
    bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9 M13.7 21a2 2 0 0 1-3.4 0', help: 'M12 22a10 10 0 1 0 0-20a10 10 0 1 0 0 20z M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3 M12 17h.01',
    star: 'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.2 1.3-6.6-4.9-4.5 6.6-.8z', file: 'M14 2H6v20h12V8z M14 2v6h6', out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
    trend: 'M3 17l6-6 4 4 8-8 M14 7h7v7', target: 'M12 22a10 10 0 1 0 0-20a10 10 0 1 0 0 20z M12 18a6 6 0 1 0 0-12a6 6 0 1 0 0 12z M12 14a2 2 0 1 0 0-4a2 2 0 1 0 0 4z',
    cal: 'M3 5h18v16H3z M3 10h18 M8 3v4 M16 3v4', wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M3 7l13-4v4 M16.5 13.5h.01', swap: 'M7 4 3 8l4 4 M3 8h14 M17 20l4-4-4-4 M21 16H7', jar: 'M7 3h10 M8 3v3l-2 3v10a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9l-2-3V3 M9 13h6', income: 'M12 3v18 M17 7.5c0-1.9-2.2-3-5-3s-5 1.1-5 3 2 2.7 5 3.5 5 1.6 5 3.5-2.2 3-5 3-5-1.1-5-3'
  };
  var ic = function (k, st) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"' + (st ? ' style="' + st + '"' : '') + '><path d="' + P[k] + '"/></svg>'; };

  // ---------- data ----------
  var DEMO = !Cloud.on;
  var KEY = DEMO ? 'chching-demo-v3' : 'chching-cache-v1';
  var H = null; // { household, members, accounts, categories, entries, recurring, rules, plans, reconciliations, notices }
  var UI = { acct: null, screen: 'loading', tab: 'home', ov: null, sub: null, period: 'month', bar: null, filter: 'all', q: '', draft: null, ce: null, imp: null, rec: null, plan: null, proj: 'avg3', toast: null, auth: { mode: 'signin', msg: '', busy: false }, pushState: null, prefs: null, invite: null, latest: null };
  var LOOK = { accent: 0, plain: false };
  try { Object.assign(LOOK, JSON.parse(localStorage.getItem('chching-look')) || {}); } catch (e) { /* none saved */ }
  var ACCENTS = [['Evergreen', '#2F5546', 'rgba(47,85,70,.09)'], ['Graphite', '#3A3F45', 'rgba(58,63,69,.09)'], ['Slate blue', '#34506E', 'rgba(52,80,110,.09)'], ['Oxblood', '#6E2F2F', 'rgba(110,47,47,.09)']];

  function seed() {
    var t = today(), Y = t.getFullYear(), Mo = t.getMonth(), D = t.getDate();
    var on = function (mBack, d) { var x = new Date(Y, Mo - mBack, 1); return M$.ymd(new Date(x.getFullYear(), x.getMonth(), Math.min(d, mBack ? M$.daysIn(x.getFullYear(), x.getMonth()) : D))); };
    var friday = new Date(Y, Mo, 1); while (friday.getDay() !== 5) friday.setDate(friday.getDate() + 1);
    var h = {
      household: { name: 'Rowland household', gross: 7400 }, members: [{ user_id: 'me', name: 'Solomon', role: 'owner' }, { user_id: 'wife', name: 'Wife', role: 'member' }],
      categories: [
        { id: 'mort', name: 'Mortgage', mode: 'fixed', amount: 1450, f: [] },
        { id: 'groc', name: 'Groceries', mode: 'formula', f: [['v', 'take'], ['o', '×'], ['n', 12, '%']] },
        { id: 'gas', name: 'Gas & auto', mode: 'fixed', amount: 400, f: [] },
        { id: 'util', name: 'Utilities', mode: 'formula', f: [['v', 'avg3']] },
        { id: 'eat', name: 'Eating out', mode: 'fixed', amount: 200, f: [] },
        { id: 'fun', name: 'Fun money', mode: 'formula', f: [['o', '('], ['v', 'take'], ['o', '−'], ['v', 'bills'], ['o', ')'], ['o', '×'], ['n', 5, '%']] },
        { id: 'xmas', name: 'Christmas', mode: 'save', amount: 100, goal: 1200, saved: 900, saved_as_of: M$.ymd(new Date(t.getFullYear(), t.getMonth(), 1)), every: 'yearly', due: t.getFullYear() + '-12-25', f: [] },
        { id: 'bday', name: 'Birthdays', mode: 'save', amount: 40, goal: 300, saved: 120, saved_as_of: M$.ymd(new Date(t.getFullYear(), t.getMonth(), 1)), every: 'yearly', due: M$.ymd(new Date(t.getFullYear(), t.getMonth() + 5, 14)), f: [] }
      ].map(function (c, i) { return Object.assign({ goal: 0, saved: 0, amount: 0, roll: false, warn: true, sort: i }, c); }),
      recurring: [
        { id: 'r1', name: 'TRC paycheck', amt: 1300, every: 'weekly', day: 1, start: M$.ymd(friday), cat: 'inc', acct: 'chk' },
        { id: 'r2', name: 'Paycheck · Wife', amt: 780, every: 'semimonthly', day: 15, cat: 'inc', acct: 'chk' },
        { id: 'r3', name: 'Mortgage', amt: -1450, every: 'monthly', day: 1, cat: 'mort', acct: 'sav' },
        { id: 'r4', name: 'Car insurance', amt: -142, every: 'monthly', day: 22, cat: 'gas', acct: 'sav' },
        { id: 'r5', name: 'Phone', amt: -118, every: 'monthly', day: 26, cat: 'util', acct: 'chk' },
        { id: 'r6', name: 'Streaming', amt: -23, every: 'monthly', day: 3, cat: 'fun', acct: 'chk' },
        { id: 'r7', name: 'Electric and gas', amt: -180, every: 'monthly', day: 28, cat: 'util', acct: 'sav', auto: false, post_from: M$.ymd(new Date(Y, Mo, 1)), open_before: 26, remind_before: 10, fee_after: 5 },
        { id: 'r8', name: 'Waterman city bill', amt: -80, every: 'quarterly', day: 31, start: M$.ymd(new Date(Y, Mo + 2, 0)), cat: 'util', acct: 'sav', auto: false, post_from: M$.ymd(t), open_before: 20, fee_after: 10, save_up: true, set_aside: 25, fund_saved: 50, fund_as_of: M$.ymd(t) }
      ].map(function (r) { return Object.assign({ active: true, auto: true, post_from: M$.ymd(new Date(Y, Mo, D + 1)) }, r); }),
      accounts: [
        { id: 'chk', name: 'Checking', institution: 'Resource Bank', kind: 'checking', spend_default: true, deposit_default: true, website: 'https://www.resourcebank.com', phone: '', email: '', notes: 'Everyday spending' },
        { id: 'sav', name: 'Bills savings', institution: 'Resource Bank', kind: 'savings', website: 'https://www.resourcebank.com', phone: '', email: '', notes: 'All the bills come out of here' },
        { id: 'ally', name: 'Investments', institution: 'Ally Bank', kind: 'investment', website: 'https://www.ally.com', phone: '', email: '', notes: '' },
        { id: 'cash', name: 'Cash in the safe', institution: 'At home', kind: 'cash', website: '', phone: '', email: '', notes: '' }
      ].map(function (a, i) { return Object.assign({ opening: 0, spend_default: false, deposit_default: false, sort: i }, a); }),
      rules: [{ id: 'u1', match: 'FUEL STOP', cat: 'gas' }, { id: 'u2', match: 'GROCERY', cat: 'groc' }, { id: 'u3', match: 'ACH ELECTRIC', cat: 'util' }, { id: 'u4', match: 'PAYROLL', cat: 'inc' }],
      plans: [{ id: 'p1', name: 'New furnace', cost: 6500, by: M$.ymd(new Date(Y, Mo + 7, 1)), saved: 1800 }],
      reconciliations: [], notices: [], entries: []
    };
    var e = function (mb, d, name, cat, amt, who, src) { h.entries.push({ id: 'd' + h.entries.length, date: on(mb, d), name: name, cat: cat, amt: amt, who: who, src: src || 'imported', note: '' }); };
    for (var mb = 3; mb >= 1; mb--) {
      var k = mb * 7;
      e(mb, 1, 'Mortgage payment', 'mort', -1450, 'Auto-pay'); e(mb, 3, 'Streaming', 'fun', -22.99, 'Auto-pay');
      [2, 9, 16, 23].forEach(function (d) { e(mb, d, 'TRC paycheck', 'inc', 1300, 'Solomon'); }); [15, 28].forEach(function (d) { e(mb, d, 'Paycheck', 'inc', 780, 'Wife'); });
      [2, 9, 16, 23].forEach(function (d, i) { e(mb, d, 'Grocery store', 'groc', -(128 + (k * (i + 3)) % 47), 'Wife'); });
      [4, 13, 24].forEach(function (d, i) { e(mb, d, 'Fuel stop', 'gas', -(48 + (k + i * 5) % 9), 'Solomon'); });
      e(mb, 22, 'Car insurance', 'gas', -142, 'Auto-pay'); e(mb, 26, 'Phone', 'util', -118, 'Auto-pay');
      e(mb, 24, 'Electric and gas', 'util', -(166 + k), 'Solomon');
      e(mb, 7, 'Date night', 'eat', -(74 + k), 'Solomon', 'manual'); e(mb, 20, 'Pizza night', 'eat', -61.5, 'Wife', 'manual');
      e(mb, 11, 'Hardware store', 'fun', -(31 + k), 'Solomon', 'manual');
      var x = new Date(Y, Mo - mb, 1); h.reconciliations.push({ month: M$.monthKey(x), status: 'done', file: 'statement.csv', matched: 24, added: 4 });
    }
    h.reconciliations = h.reconciliations.filter(function (r) { return r.month !== M$.monthKey(new Date(Y, Mo - 1, 1)); });
    [[1, 'Mortgage payment', 'mort', -1450, 'Auto-pay', 'matched'], [2, 'Grocery store', 'groc', -118.27, 'Wife', 'matched'], [3, 'Streaming', 'fun', -22.99, 'Auto-pay', 'imported'],
      [4, 'Fuel stop', 'gas', -51.03, 'Solomon', 'matched'], [5, 'TRC paycheck', 'inc', 1300, 'Solomon', 'imported'], [12, 'TRC paycheck', 'inc', 1300, 'Solomon', 'imported'], [6, 'Steakhouse dinner', 'eat', -84.5, 'Solomon', 'manual'],
      [7, 'Toy store', 'xmas', -86.4, 'Solomon', 'manual'], [8, 'Grocery pickup', 'groc', -142.1, 'Wife', 'matched'], [9, 'Cash from ATM', 'xfer', -100, 'Solomon', 'manual'],
      [10, 'Coffee', 'fun', -6.75, 'Wife', 'manual'], [11, 'Farmers market', 'groc', -24, 'Wife', 'manual'], [13, 'Taco night', 'eat', -58, 'Wife', 'manual'],
      [14, 'Online order', null, -61.18, 'Bank', 'review'], [15, 'Paycheck', 'inc', 780, 'Wife', 'imported'], [15, 'Grocery store', 'groc', -86.41, 'Wife', 'matched'],
      [16, 'Fuel stop', 'gas', -48.2, 'Solomon', 'matched']].forEach(function (r) { e(0, r[0], r[1], r[2], r[3], r[4], r[5]); });
    // Bills come out of savings, cash buys come out of cash, everything else is checking. Then set the
    // opening amounts so today's balances look like a real household.
    var fromSav = /mortgage|insurance|electric/i;
    h.entries.forEach(function (x) { x.acct = fromSav.test(x.name) ? 'sav' : /farmers|coffee/i.test(x.name) ? 'cash' : 'chk'; if (x.cat === 'xfer') x.to = 'cash'; });
    [['chk', 2412.55], ['sav', 3108.2], ['ally', 1000], ['cash', 300]].forEach(function (b) { h.accounts.find(function (a) { return a.id === b[0]; }).opening = M$.openingFor(h, b[0], b[1]); });
    return h;
  }
  function blank() { return { household: { name: 'Our household', gross: 0 }, members: [], accounts: [], categories: [], entries: [], recurring: [], rules: [], plans: [], reconciliations: [], notices: [] }; }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(H)); } catch (e) { /* full or blocked */ } }
  function saveLook() { try { localStorage.setItem('chching-look', JSON.stringify(LOOK)); } catch (e) { /* blocked */ } }
  var TABLE_KEY = { accounts: ['id'], categories: ['id'], entries: ['id'], recurring: ['id'], rules: ['id'], plans: ['id'], reconciliations: ['month'] };
  function put(table, row) {
    var k = TABLE_KEY[table][0], list = H[table], i = list.findIndex(function (x) { return x[k] === row[k]; });
    if (i >= 0) list[i] = row; else list.push(row);
    store(); if (!DEMO) Cloud.put(table, row);
  }
  function drop(table, keyVal) {
    var k = TABLE_KEY[table][0]; H[table] = H[table].filter(function (x) { return x[k] !== keyVal; });
    store(); if (!DEMO) { var key = {}; key[k] = keyVal; Cloud.del(table, key); }
  }

  // ---------- helpers ----------
  var cat = function (id) { return H.categories.find(function (c) { return c.id === id; }); };
  var catName = function (id) { return id === 'inc' ? 'Income' : id === 'xfer' ? 'Move between accounts' : (cat(id) ? cat(id).name : 'Needs a category'); };
  var accts = function () { return (H.accounts || []).slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); }); };
  var acct = function (id) { return (H.accounts || []).find(function (a) { return a.id === id; }); };
  var acctName = function (id) { var a = acct(id); return a ? a.name : ''; };
  var defAcct = function (kind) { var l = accts(), a = l.find(function (x) { return x[kind === 'deposit' ? 'deposit_default' : 'spend_default']; }) || l[0]; return a ? a.id : null; };
  var KINDS = { checking: 'Checking', savings: 'Savings', investment: 'Investments', cash: 'Cash', credit: 'Credit card', other: 'Other' };
  var dshort = function (d) { return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  // Paychecks and auto-pay bills whose dates have come log themselves, into their accounts.
  function runAuto() {
    if (!H || !H.recurring) return 0;
    var add = M$.autoPost(hh(), today()), last = {};
    add.forEach(function (e) { put('entries', e); var rid = e.id.split(':')[1]; if (!last[rid] || e.date > last[rid]) last[rid] = e.date; });
    Object.keys(last).forEach(function (rid) { var r = H.recurring.find(function (x) { return x.id === rid; }); if (r) put('recurring', Object.assign({}, r, { last_posted: last[rid] })); });
    return add.length;
  }
  var sortedCats = function () { return H.categories.slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); }); };
  var hh = function () { return Object.assign({}, H, { categories: sortedCats(), recurring: H.recurring.filter(function (r) { return r.active !== false; }), gross: +H.household.gross || 0 }); };
  var me = function () { return DEMO ? 'Solomon' : (Cloud.myName() || 'Me'); };
  var unread = function () { return ((H && H.notices) || []).filter(function (n) { return !n.read_at; }).length; };
  var lastMonthKey = function () { var t = today(); return M$.monthKey(new Date(t.getFullYear(), t.getMonth() - 1, 1)); };
  var reconDue = function () { var k = lastMonthKey(); return !H.reconciliations.some(function (r) { return r.month === k && r.status === 'done'; }); };

  // In demo mode the phone makes its own notices; with an account the server sends them.
  function demoNotices() {
    if (!DEMO) return;
    var t = today(), all = { bills: true, over: true, reconcile: true, plans: false };
    var out = M$.billsToPay(hh(), t).map(function (b) { return { kind: 'bill', title: b.r.name + ' ' + billWord(b), body: money(-b.r.amt) + ' from ' + (acctName(b.r.acct) || 'your account') + '.', key: 'due:' + b.id }; });
    M$.notices(hh(), t, all).forEach(function (n) { if (!out.some(function (o) { return o.key === n.key; })) out.push(n); });
    if (reconDue() && !out.some(function (o) { return o.kind === 'reconcile'; })) out.push({ kind: 'reconcile', title: MONL[new Date(t.getFullYear(), t.getMonth() - 1, 1).getMonth()] + ' statement check', body: 'Import the statement so every entry is matched to the bank.', key: 'reconcile-demo' });
    var read = {}; (H.notices || []).forEach(function (n) { if (n.read_at) read[n.key] = n.read_at; });
    H.notices = out.map(function (o, i) { return Object.assign({ id: i, created_at: new Date().toISOString(), read_at: read[o.key] || null }, o); });
  }
  function badge() {
    var n = unread();
    if ('setAppBadge' in navigator) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(function () { /* not installed */ });
  }

  // ---------- frame ----------
  // The logo is a sharp PNG, not the SVG: iPhone Safari draws the SVG's marble filters at low resolution, which looked blurry.
  function head() {
    var t = today(), n = unread();
    return '<header><div class="mark" aria-hidden="true">' + mark() + '</div><div class="hh"><b>' + esc(H.household.name) + '</b><span>' + MONL[t.getMonth()] + ' ' + t.getFullYear() + (H.members.length > 1 ? ' · shared' : '') + (DEMO ? ' · demo' : '') + '</span></div>' +
      '<button class="rb" data-a="ov" data-v="search" aria-label="Search">' + ic('search') + '</button>' +
      '<button class="rb" data-a="ov" data-v="settings" aria-label="Settings' + (n ? ', ' + n + ' new notifications' : '') + '">' + ic('gear') + (n ? '<span class="cnt">' + n + '</span>' : (UI.latest ? '<span class="dot"></span>' : '')) + '</button></header>';
  }
  function mark() { return '<img src="icons/logo-256.png" width="40" height="40" alt="">'; }
  function navBar() {
    return '<nav>' + [['home', 'Home', 'home'], ['budget', 'Budget', 'budget'], ['expenses', 'Expenses', 'exp'], ['reports', 'Reports', 'rep']].map(function (x) {
      return '<button class="' + (UI.tab === x[0] ? 'on' : '') + '" data-a="tab" data-v="' + x[0] + '"' + (UI.tab === x[0] ? ' aria-current="page"' : '') + '>' + ic(x[2]) + x[1] + '</button>';
    }).join('') + '</nav>';
  }
  var SRC = { matched: 'Matched to statement', manual: 'Logged by hand', imported: 'From statement', review: 'Needs a category', recurring: 'Recurring' };
  function billWord(b) {
    return { late: 'is late. Fees have started', overdue: 'was due ' + dshort(b.due), today: 'is due today', open: 'can be paid now · due ' + dshort(b.due), upcoming: 'is due ' + dshort(b.due) }[b.status];
  }
  function billRow(b) {
    var r = b.r, f = M$.savesUp(r) ? M$.fund(r, H.entries, today()) : null, bad = b.status === 'late' || b.status === 'overdue';
    var sub = (b.status === 'late' ? 'Late fees started ' + dshort(b.fee) : b.status === 'overdue' ? 'Was due ' + dshort(b.due) + (b.fee ? ' · fees after ' + dshort(M$.addDays(b.fee, -1)) : '') : 'Due ' + dshort(b.due) + (b.open && b.status !== 'open' ? ' · can pay from ' + dshort(b.open) : '') + (b.fee ? ' · fees after ' + dshort(M$.addDays(b.fee, -1)) : '')) +
      (f ? ' · ' + whole(f.saved) + ' saved' : '') + (r.acct ? ' · ' + esc(acctName(r.acct)) : '');
    return '<div class="row"><div class="ico' + (bad ? ' bad' : b.status === 'open' || b.status === 'today' ? ' warn' : '') + '">' + ic('cal') + '</div><button class="t" data-a="rec" data-v="' + esc(r.id) + '" style="text-align:left"><b>' + esc(r.name) + ' · ' + whole(-r.amt) + '</b><span>' + sub + '</span></button><button class="chip on" data-a="paybill" data-v="' + esc(r.id) + '">Pay</button></div>';
  }
  function acctRow(a, bal) {
    var held = H.recurring.filter(function (r) { return M$.savesUp(r) && r.acct === a.id && r.active !== false; }).reduce(function (x, r) { return x + Math.max(0, M$.fund(r, H.entries, today()).saved); }, 0);
    return '<button class="row" data-a="acct" data-v="' + esc(a.id) + '"><div class="ico">' + ic(a.kind === 'cash' ? 'wallet' : a.kind === 'investment' ? 'trend' : 'bank') + '</div><div class="t"><b>' + esc(a.name) + '</b><span>' + esc([a.institution, KINDS[a.kind]].filter(Boolean).join(' · ')) + (held ? ' · ' + whole(held) + ' set aside' : '') + '</span></div><div class="amt' + (bal < 0 ? ' neg' : '') + '">' + money(bal, true) + '</div></button>';
  }
  function txRow(t, big) {
    var d = M$.parse(t.date);
    return '<button class="row" data-a="edit" data-v="' + esc(t.id) + '">' + (big ? '<div class="day"><b>' + d.getDate() + '</b><span>' + MON[d.getMonth()] + '</span></div>' : '') +
      '<div class="t"><b>' + esc(t.name) + '</b><span>' + esc(catName(t.cat)) + (t.acct && acct(t.acct) ? ' · ' + esc(acctName(t.acct)) + (t.cat === 'xfer' && t.to ? ' → ' + esc(acctName(t.to)) : '') : '') + ' · ' + esc(t.who) + (big ? '' : ' · ' + MON[d.getMonth()] + ' ' + d.getDate()) + '</span>' +
      (big ? '<div><span class="tag tg-' + esc(t.src) + '">' + (SRC[t.src] || '') + '</span></div>' : '') + '</div><div class="amt ' + (t.amt > 0 ? 'pos' : '') + '">' + (t.cat === 'xfer' ? money(-t.amt, true) : sgn(t.amt)) + '</div></button>';
  }

  // ---------- tabs ----------
  function home() {
    var t = today(), s = M$.monthSummary(hh(), t), dim = M$.daysIn(t.getFullYear(), t.getMonth());
    var up = H.recurring.filter(function (r) { return r.active !== false; }).map(function (r) { return { r: r, d: M$.nextDate(r, t) }; }).filter(function (x) { return x.d; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 3);
    var recent = H.entries.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 4);
    var lm = new Date(t.getFullYear(), t.getMonth() - 1, 1), plan = H.plans[0], a = plan ? M$.afford(hh(), plan, t) : null;
    var bills = M$.billsToPay(hh(), t), bal = M$.balances(hh()), al = accts(), total = al.reduce(function (x, y) { return x + (bal[y.id] || 0); }, 0);
    return '<div class="card pad">' +
      '<div class="lab">' + MONL[t.getMonth()] + ' · day ' + t.getDate() + ' of ' + dim + '</div>' +
      '<div class="big" style="margin-top:6px">' + whole(Math.abs(s.left)) + '</div><div class="mu">' + (s.left >= 0 ? 'left to spend this month' : 'over plan this month') + '</div>' +
      '<div style="position:relative;margin-top:16px"><div class="track" style="height:8px"><div class="fill' + (s.left < 0 ? ' over' : '') + '" style="width:' + (s.planned ? Math.min(100, s.spent / s.planned * 100) : 0) + '%"></div></div><div class="today" style="left:' + (t.getDate() / dim * 100) + '%"></div></div>' +
      '<div class="spread"><span>' + whole(s.spent) + ' of ' + whole(s.planned) + ' spent</span><span>Line marks today</span></div>' +
      '<button class="btn s" style="margin-top:14px" data-a="ov" data-v="proj">' + ic('trend') + 'Project next month</button></div>' +
      (bills.length ? '<div class="sec"><h2>Bills to pay</h2><span class="lab">' + bills.length + '</span></div><div class="card">' + bills.map(billRow).join('') + '</div>' : '') +
      (reconDue() ? '<div class="card task"><div class="ico warn">' + ic('cal') + '</div><div class="t"><b>' + MONL[lm.getMonth()] + ' statement check</b><span>Monthly task · import the statement and match it</span></div><button class="chip" data-a="ov" data-v="import">Start</button></div>' : '') +
      '<div class="card pad stack"><div class="spread" style="margin:0"><h2>Quick log</h2><span class="lab" style="font-weight:500">Tap, type amount, save</span></div>' +
      '<div class="chips">' + sortedCats().filter(function (c) { return c.mode !== 'save' && !/mortgage|rent/i.test(c.name); }).slice(0, 5).map(function (c) { return '<button class="chip" data-a="quick" data-v="' + esc(c.id) + '">' + esc(c.name) + '</button>'; }).join('') + '</div>' +
      '<button class="btn p" data-a="add">' + ic('plus') + 'Log expense or income</button></div>' +
      (a ? '<div class="sec"><h2>Can we afford it?</h2><button class="link" data-a="tab" data-v="reports">All plans</button></div><button class="card row plan" data-a="plan" data-v="' + esc(plan.id) + '"><div class="ico">' + ic('target') + '</div><div class="t"><b>' + esc(plan.name) + ' · ' + whole(plan.cost) + '</b><span>by ' + M$.parse(plan.by).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) + '</span></div><span class="tag ' + (a.ok ? 'tg-matched' : 'tg-review') + '">' + (a.ok ? 'On track' : 'Short ' + whole(a.short)) + '</span></button>' : '') +
      '<div class="sec"><h2>Accounts' + (al.length ? ' · ' + money(total) : '') + '</h2><button class="link" data-a="acct" data-v="">' + ic('plus', 'width:18px;height:18px') + 'Add</button></div>' +
      '<div class="card">' + (al.length ? al.map(function (x) { return acctRow(x, bal[x.id] || 0); }).join('') : '<button class="row" data-a="acct" data-v=""><div class="ico">' + ic('bank') + '</div><div class="t"><b>Add your accounts</b><span>Checking, savings, investments, cash. Type what is in each today.</span></div>' + ic('chev', 'color:var(--mu)') + '</button>') + '</div>' +
      (al.length > 1 ? '<button class="btn s" data-a="move">' + ic('swap') + 'Move money between accounts</button>' : '') +
      '<div class="sec"><h2>Coming up</h2><button class="link" data-a="tab" data-v="budget">All recurring</button></div>' +
      '<div class="card">' + (up.length ? up.map(function (x) { return '<button class="row" data-a="rec" data-v="' + esc(x.r.id) + '"><div class="ico' + (x.r.amt > 0 ? ' inc' : '') + '">' + ic('repeat') + '</div><div class="t"><b>' + esc(x.r.name) + '</b><span>' + x.d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }) + '</span></div><div class="amt ' + (x.r.amt > 0 ? 'pos' : '') + '">' + sgn(x.r.amt, false) + '</div></button>'; }).join('') : '<p class="empty">Add your paychecks and bills on the Budget tab.</p>') + '</div>' +
      '<div class="sec"><h2>Recent</h2><button class="link" data-a="tab" data-v="expenses">See all</button></div>' +
      '<div class="card">' + (recent.length ? recent.map(function (x) { return txRow(x); }).join('') : '<p class="empty">Nothing logged yet.</p>') + '</div>' +
      (DEMO ? '<p class="note">Trial mode. What you add stays on this phone until accounts are switched on.</p>' : '');
  }
  function budget() {
    var t = today(), s = M$.monthSummary(hh(), t), saves = H.recurring.filter(function (r) { return M$.savesUp(r) && r.active !== false; }), saveCats = s.cats.filter(function (x) { return x.save; });
    return '<div class="grid3"><div class="card stat"><span>Take-home</span><b class="pos">' + whole(s.expected) + '</b></div><div class="card stat"><span>Planned</span><b>' + whole(s.planned) + '</b></div><div class="card stat"><span>Unplanned</span><b>' + whole(s.expected - s.planned - s.setAside) + '</b></div></div>' +
      '<div class="sec"><h2>Categories</h2><button class="link" data-a="cat" data-v="">' + ic('plus', 'width:18px;height:18px') + 'Add</button></div>' +
      '<div class="card">' + (s.cats.filter(function (x) { return !x.save; }).length ? s.cats.filter(function (x) { return !x.save; }).map(function (x) {
        var c = x.cat, left = x.over ? whole(x.spent - x.budget) + ' over' : Math.abs(x.left) < 0.5 ? 'Paid' : whole(x.left) + ' left';
        return '<button class="row col" data-a="cat" data-v="' + esc(c.id) + '"><div class="spread" style="margin:0"><b>' + esc(c.name) + '</b><span class="' + (x.over ? 'neg' : 'mu') + '" style="font-weight:600;font-size:14px;display:flex;gap:4px;align-items:center">' + left + ic('chev', 'width:16px;height:16px') + '</span></div>' +
          '<div class="track"><div class="fill' + (x.over ? ' over' : '') + '" style="width:' + x.pct + '%"></div></div><div class="spread sm"><span>' + (c.mode === 'formula' ? '<i class="fx">fx</i> ' : '') + esc(M$.ruleText(c)) + '</span><span class="nw">' + whole(x.spent) + ' of ' + whole(x.budget) + '</span></div></button>';
      }).join('') : '<p class="empty">No categories yet. Add your first one.</p>') + '</div>' +
      (s.uncategorized ? '<button class="card row" data-a="filter-review"><div class="ico warn">' + ic('tag') + '</div><div class="t"><b>' + whole(s.uncategorized) + ' needs a category</b><span>Tap to sort it</span></div>' + ic('chev', 'color:var(--mu)') + '</button>' : '') +
      (saves.length + saveCats.length ? '<div class="sec"><h2>Saving up <span class="nt">· ' + whole(s.setAside + saveCats.reduce(function (a, x) { return a + x.budget; }, 0)) + ' a month</span></h2><button class="link" data-a="newsave">' + ic('plus', 'width:18px;height:18px') + 'Add</button></div><div class="card">' + saveCats.map(function (x) {
        var c = x.cat, f = M$.catFund(c, H.entries, t), pct = f.goal ? Math.min(100, Math.max(0, f.saved) / f.goal * 100) : 0;
        return '<button class="row col" data-a="cat" data-v="' + esc(c.id) + '"><div class="spread" style="margin:0"><b>' + esc(c.name) + '</b><span class="mu" style="font-weight:600;font-size:14px">' + whole(f.saved) + ' of ' + whole(f.goal) + '</span></div><div class="track"><div class="fill" style="width:' + pct + '%"></div></div>' +
          '<div class="spread sm"><span>Setting aside ' + whole(+c.amount || 0) + '/mo · ' + ({ once: 'once', quarterly: 'every 3 months', semiannual: 'every 6 months', yearly: 'every year' }[c.every || 'yearly']) + '</span><span class="nw">' + (f.due ? dshort(f.due) : '') + '</span></div>' +
          (f.due ? (f.short ? '<span class="tag tg-review" style="align-self:flex-start">' + whole(f.short) + ' short' + (f.monthsLeft ? ' by then · set aside ' + whole(f.suggest) + '/mo' : ' for ' + dshort(f.due)) + '</span>' : '<span class="tag tg-matched" style="align-self:flex-start">On track</span>') : '') + (x.actual ? '<span class="lab" style="font-weight:500">' + whole(x.actual) + ' spent from it this month</span>' : '') + '</button>';
      }).join('') + saves.map(function (r) {
        var f = M$.fund(r, H.entries, t), pct = f.expect ? Math.min(100, Math.max(0, f.saved) / f.expect * 100) : 0;
        return '<button class="row col" data-a="rec" data-v="' + esc(r.id) + '"><div class="spread" style="margin:0"><b>' + esc(r.name) + '</b><span class="mu" style="font-weight:600;font-size:14px">' + whole(f.saved) + ' of ~' + whole(f.expect) + '</span></div><div class="track"><div class="fill" style="width:' + pct + '%"></div></div>' +
          '<div class="spread sm"><span>Setting aside ' + whole(+r.set_aside || 0) + '/mo · ' + M$.EVERY[r.every].toLowerCase() + '</span><span class="nw">' + (f.due ? 'due ' + dshort(f.due) : '') + '</span></div>' +
          (f.short ? '<span class="tag tg-review" style="align-self:flex-start">' + whole(f.short) + ' short by then · set aside ' + whole(f.suggest) + '/mo</span>' : '<span class="tag tg-matched" style="align-self:flex-start">On track</span>') + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="sec"><h2>Recurring income and bills</h2><button class="link" data-a="rec" data-v="">' + ic('plus', 'width:18px;height:18px') + 'Add</button></div>' +
      '<div class="card">' + (H.recurring.length ? H.recurring.slice().sort(function (a, b) { return b.amt - a.amt; }).map(function (r) { var n = M$.nextDate(r, t); return '<button class="row" data-a="rec" data-v="' + esc(r.id) + '"><div class="ico' + (r.amt > 0 ? ' inc' : '') + '">' + ic('repeat') + '</div><div class="t"><b>' + esc(r.name) + '</b><span>' + M$.EVERY[r.every] + (n ? ' · next ' + n.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '') + (r.acct && acct(r.acct) ? ' · ' + esc(acctName(r.acct)) : '') + (M$.isAuto(r) ? '' : ' · you pay') + (r.active === false ? ' · paused' : '') + '</span></div><div class="amt ' + (r.amt > 0 ? 'pos' : '') + '">' + sgn(r.amt, false) + '</div></button>'; }).join('') : '<p class="empty">Add paychecks and bills so Coming up and projections know about them.</p>') + '</div>';
  }
  function expenses() {
    var f = { all: function () { return true; }, review: function (t) { return t.src === 'review' || !t.cat; }, manual: function (t) { return t.src === 'manual'; }, bank: function (t) { return t.src !== 'manual'; } }[UI.filter];
    var list = H.entries.filter(f).sort(function (a, b) { return b.date.localeCompare(a.date); }), nrev = H.entries.filter(function (t) { return t.src === 'review' || !t.cat; }).length, more = list.length > 120;
    return '<div class="grid2"><button class="btn p" data-a="add">' + ic('plus') + 'Log</button><button class="btn s" data-a="ov" data-v="import">' + ic('up') + 'Import</button></div>' +
      '<div class="hs">' + [['all', 'All'], ['review', 'Needs a category · ' + nrev], ['manual', 'Logged by hand'], ['bank', 'From statement']].map(function (x) { return '<button class="chip ' + (UI.filter === x[0] ? 'on' : '') + '" data-a="filter" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card">' + (list.length ? list.slice(0, 120).map(function (t) { return txRow(t, true); }).join('') : '<p class="empty">Nothing here.</p>') + '</div>' + (more ? '<p class="note">Showing the latest 120. Search finds older ones.</p>' : '');
  }
  function reports() {
    var t = today(), r = M$.report(hh(), t, UI.period), mx = Math.max.apply(null, [1].concat(r.bars.map(function (b) { return b[1]; }))), tot = r.top.reduce(function (a, x) { return a + x[1]; }, 0) || 1;
    var sel = UI.bar != null && r.bars[UI.bar] ? r.bars[UI.bar][0] + ': ' + whole(r.bars[UI.bar][1]) : 'Tap a bar';
    var range = UI.period === 'week' ? MON[r.from.getMonth()] + ' ' + r.from.getDate() + ' – ' + MON[r.to.getMonth()] + ' ' + r.to.getDate() : UI.period === 'month' ? MONL[t.getMonth()] + ' ' + t.getFullYear() : UI.period === 'quarter' ? 'Q' + (Math.floor(t.getMonth() / 3) + 1) + ' ' + t.getFullYear() : String(t.getFullYear());
    return '<div class="seg" role="tablist">' + [['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year']].map(function (x) { return '<button role="tab" aria-selected="' + (UI.period === x[0]) + '" class="' + (UI.period === x[0] ? 'on' : '') + '" data-a="period" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="spread" style="margin:2px 2px 0"><b style="font-size:22px">' + range + '</b><span class="lab">' + (UI.period === 'week' ? 'Last 7 days' : 'So far') + '</span></div>' +
      '<div class="grid3"><div class="card stat"><span>Spent</span><b>' + whole(r.spent) + '</b></div><div class="card stat"><span>Income</span><b>' + whole(r.income) + '</b></div><div class="card stat"><span>Kept</span><b class="' + (r.kept >= 0 ? 'pos' : 'neg') + '">' + whole(r.kept) + '</b></div></div>' +
      '<div class="card pad"><div class="spread" style="margin:0"><h2>Spending</h2><b style="font-size:14px">' + sel + '</b></div><div class="bars">' + r.bars.map(function (b, i) { return '<button class="' + (UI.bar === i ? 'on' : '') + '" data-a="bar" data-v="' + i + '" aria-label="' + b[0] + ': ' + whole(b[1]) + '"><i style="height:' + Math.max(1.5, b[1] / mx * 100) + '%"></i></button>'; }).join('') + '</div><div class="bl">' + r.bars.map(function (b) { return '<span>' + b[0] + '</span>'; }).join('') + '</div></div>' +
      '<div class="card pad stack"><h2>Where it went</h2>' + (r.top.length ? r.top.map(function (x) { return '<div><div class="spread sm" style="color:var(--ink);font-size:14px;margin-bottom:6px"><span style="font-weight:600">' + esc(x[0]) + '</span><span><b>' + whole(x[1]) + '</b> <span class="mu">' + Math.round(x[1] / tot * 100) + '%</span></span></div><div class="track"><div class="fill" style="width:' + (x[1] / r.top[0][1] * 100) + '%"></div></div></div>'; }).join('') : '<p class="empty" style="padding:0">No spending in this period yet.</p>') + '</div>' +
      '<div class="grid2"><button class="btn s" data-a="ov" data-v="proj">' + ic('trend') + 'Project next month</button><button class="btn s" data-a="plan" data-v="">' + ic('target') + 'Can we afford it?</button></div>' +
      (H.plans.length ? '<div class="sec"><h2>Plans</h2></div><div class="card">' + H.plans.map(function (p) { var a = M$.afford(hh(), p, t); return '<button class="row" data-a="plan" data-v="' + esc(p.id) + '"><div class="ico">' + ic('target') + '</div><div class="t"><b>' + esc(p.name) + ' · ' + whole(p.cost) + '</b><span>by ' + M$.parse(p.by).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + '</span></div><span class="tag ' + (a.ok ? 'tg-matched' : 'tg-review') + '">' + (a.ok ? 'On track' : 'Short ' + whole(a.short)) + '</span></button>'; }).join('') + '</div>' : '') +
      '<button class="btn s" data-a="print">' + ic('down') + 'Save this report as PDF</button>';
  }

  // ---------- sign-in and household setup ----------
  function login() {
    var a = UI.auth, m = a.mode;
    var title = { signin: 'Sign in', signup: 'Create your account', reset: 'Reset your password', newpw: 'Choose a new password' }[m];
    return '<div class="login"><div class="brand">' + bigMark() + '' + wordmark() + '<p>Hear it before you spend it.</p></div>' +
      '<form class="card stack" id="authf" data-mode="' + m + '"><h2 style="font-size:18px">' + title + '</h2>' +
      (m === 'signup' ? '<label class="fld"><span class="lab">Your first name</span><input id="au-name" autocomplete="given-name" required></label>' : '') +
      (m !== 'newpw' ? '<label class="fld"><span class="lab">Email</span><input id="au-email" type="email" autocomplete="email" required placeholder="you@example.com"></label>' : '') +
      (m !== 'reset' ? '<label class="fld"><span class="lab">' + (m === 'newpw' ? 'New password' : 'Password') + '</span><input id="au-pw" type="password" minlength="8" autocomplete="' + (m === 'signin' ? 'current-password' : 'new-password') + '" required></label>' : '') +
      (m === 'signup' ? agreeBox('au-agree', 'I am 18 or older and I have read and agree to the ') : '') +
      (a.msg ? '<p class="msg' + (a.err ? ' err' : '') + '" role="status">' + esc(a.msg) + '</p>' : '') +
      '<button class="btn p" type="submit"' + (a.busy || (m === 'signup' && !a.agree) ? ' disabled' : '') + '>' + (a.busy ? 'One moment…' : { signin: 'Sign in', signup: 'Create account', reset: 'Email me a reset link', newpw: 'Save password' }[m]) + '</button>' +
      (m === 'signin' ? '<div class="spread" style="margin:0"><button type="button" class="link" data-a="authmode" data-v="reset">Forgot password?</button><button type="button" class="link" data-a="authmode" data-v="signup">Create an account</button></div>' : '<button type="button" class="link" style="align-self:center" data-a="authmode" data-v="signin">Back to sign in</button>') +
      '</form><div class="card row" style="align-items:flex-start">' + ic('users', 'color:var(--ac)') + '<p class="mu" style="margin:0;font-size:14px">You and your wife each have your own sign-in. You both see and edit the same household budget, and every entry shows who logged it.</p></div>' + policyLink() + '</div>';
  }
  function policyLink() { return '<a class="link" style="align-self:center" href="privacy.html">Privacy Policy</a>'; }
  // The agreement checkbox. It starts unticked, and the button beside it stays off until it is ticked.
  function agreeBox(id, words) {
    return '<label class="agree"><input type="checkbox" id="' + id + '"' + (UI.auth.agree ? ' checked' : '') + '><span>' + words + '<a href="privacy.html">Privacy Policy</a> (version ' + POLICY_VERSION + ').</span></label>';
  }
  // Shown after sign-in when this person hasn't agreed to the current Privacy Policy. Nothing loads until they do.
  function consentScreen() {
    var c = UI.consent || {}, prev = c.agreed && c.agreed.version;
    return '<div class="login"><div class="brand">' + bigMark() + '<h1>' + (prev ? 'We Updated Our Privacy Policy' : 'Our Privacy Policy') + '</h1><p>' +
      (prev ? 'You agreed to version ' + esc(prev) + '. Please read version ' + POLICY_VERSION + ' and agree to keep using Ch-Ching.' : 'Before you go on, please read how Ch-Ching handles your information and agree to it.') + '</p></div>' +
      '<form class="card stack" id="consentf">' + agreeBox('cn-agree', 'I am 18 or older and I have read and agree to the ') +
      (UI.auth.msg ? '<p class="msg err" role="status">' + esc(UI.auth.msg) + '</p>' : '') +
      '<button class="btn p" type="submit"' + (UI.auth.agree && !UI.auth.busy ? '' : ' disabled') + '>' + (UI.auth.busy ? 'One moment…' : 'Agree and continue') + '</button></form>' +
      '<button class="link" style="align-self:center" data-a="signout">Sign out</button></div>';
  }
  // The name, with the logo's cent sign standing in for both C's.
  function cent() { return '<svg class="cent" viewBox="280 196 480 628" aria-hidden="true"><path d="M690 352a212 212 0 1 0 0 320" fill="none" stroke="currentColor" stroke-width="100" stroke-linecap="round"/><path d="M520 214V806" stroke="currentColor" stroke-width="64" stroke-linecap="round"/></svg>'; }
  function wordmark() { return '<h1 class="wordmark" aria-label="Ch-Ching">' + cent() + '<span aria-hidden="true">h-</span>' + cent() + '<span aria-hidden="true">hing</span></h1>'; }
  function bigMark() { return '<img class="bigmark" src="icons/logo-256.png" width="76" height="76" alt="">'; }
  function setup() {
    var a = UI.auth;
    return '<div class="login"><div class="brand">' + bigMark() + '<h1>Welcome, ' + esc(me()) + '</h1><p>Start your household budget, or join the one your spouse started.</p></div>' +
      '<form class="card stack" id="hhf"><h2 style="font-size:18px">Start our household</h2><label class="fld"><span class="lab">Household name</span><input id="hh-name" value="Rowland household"></label><button class="btn p" type="submit">Start it</button></form>' +
      '<form class="card stack" id="joinf"><h2 style="font-size:18px">Join with an invite code</h2><label class="fld"><span class="lab">Code from your spouse</span><input id="hh-code" autocapitalize="characters" placeholder="8 letters and numbers"></label><button class="btn s" type="submit">Join</button></form>' +
      (a.msg ? '<p class="msg' + (a.err ? ' err' : '') + '">' + esc(a.msg) + '</p>' : '') + '<button class="link" style="align-self:center" data-a="signout">Sign out</button>' + policyLink() + '</div>';
  }

  // ---------- overlays ----------
  // Every overlay: a still header (title, X at top right), a body that scrolls and bounces, and a still footer for Save.
  function panel(o) {
    var head = '<div class="ph">' + (o.sheet ? '<div class="grab"></div>' : '') + '<div class="phr">' +
      (o.back ? '<button class="rb" data-a="' + o.back[0] + '" data-v="' + (o.back[1] || '') + '" aria-label="Back">' + ic('left') + '</button>' : '') +
      '<h1>' + o.title + '</h1><button class="rb" data-a="close" aria-label="Close">' + ic('x') + '</button></div>' + (o.top || '') + '</div>';
    return '<div class="ov' + (o.sheet ? ' sheet' : '') + '"' + (o.sheet ? ' data-a="close-bg"' : '') + '><div class="panel" role="dialog" aria-modal="true">' + head +
      '<div class="pb"><div class="pbi">' + o.body + '</div></div>' + (o.foot ? '<div class="pf">' + o.foot + '</div>' : '') + '</div></div>';
  }
  function saveBar(save, del) { return (del || '') + save; }
  function ovSearch() {
    var q = UI.q.trim().toLowerCase(), t = today();
    var cats = q ? H.categories.filter(function (c) { return c.name.toLowerCase().indexOf(q) >= 0; }) : [];
    var tx = q ? H.entries.filter(function (e) { return (e.name + ' ' + catName(e.cat) + ' ' + e.who + ' ' + e.note + ' ' + Math.abs(e.amt).toFixed(2)).toLowerCase().indexOf(q) >= 0; }).sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 60) : [];
    var s = M$.monthSummary(hh(), t);
    return panel({ title: 'Search', top: '<label class="fld" style="position:relative"><span class="sicon">' + ic('search') + '</span><input id="q" type="search" enterkeyhint="search" style="padding-left:46px" placeholder="Search entries, categories, people" aria-label="Search" value="' + esc(UI.q) + '"></label>', body:
      '<div class="chips">' + sortedCats().slice(1, 4).map(function (c) { return c.name; }).concat(['Paycheck']).map(function (x) { return '<button class="chip" data-a="qs" data-v="' + esc(x) + '">' + esc(x) + '</button>'; }).join('') + '</div><div id="sr">' +
      (q ? (cats.length + tx.length ? (cats.length ? '<div class="sec"><h2>Categories</h2></div><div class="card" style="margin-top:10px">' + cats.map(function (c) { var x = s.cats.find(function (y) { return y.cat.id === c.id; }); return '<button class="row" data-a="cat" data-v="' + esc(c.id) + '"><div class="ico">' + ic('tag') + '</div><div class="t"><b>' + esc(c.name) + '</b><span>' + whole(x.spent) + ' of ' + whole(x.budget) + ' this month</span></div></button>'; }).join('') + '</div>' : '') +
        (tx.length ? '<div class="sec" style="margin-top:14px"><h2>Entries · ' + tx.length + '</h2></div><div class="card" style="margin-top:10px">' + tx.map(function (x) { return txRow(x); }).join('') + '</div>' : '') : '<p class="note" style="margin-top:30px">No matches.</p>') : '<p class="note" style="margin-top:30px">Try a store, a category, an amount or a name.</p>') + '</div>' });
  }
  var SETTINGS = [
    ['Account', [['profile', 'Profile', 'user'], ['household', 'Household And Sharing', 'users'], ['security', 'Sign-In And Security', 'lock'], ['privacy', 'Privacy And Your Data', 'file']]],
    ['Budget Setup', [['accounts', 'Accounts', 'bank'], ['cats', 'Categories And Formulas', 'tag'], ['recurring', 'Recurring Income And Bills', 'repeat'], ['rules', 'Statement Import Rules', 'up'], ['income', 'Income For Formulas', 'income'], ['bank', 'Bank Connection', 'bank']]],
    ['Preferences', [['notify', 'Notifications', 'bell'], ['appearance', 'Appearance', 'brush']]],
    ['Support', [['version', 'App Version', 'down'], ['help', 'Help Center', 'help'], ['new', 'What\u2019s New', 'star']]]
  ];
  function subText(id) {
    return {
      profile: me() + (DEMO ? '' : ' · ' + (Cloud.user ? Cloud.user.email : '')), household: H.members.length + (H.members.length === 1 ? ' member' : ' members') + ' · invite your spouse', security: 'Password, delete account', privacy: 'Policy, download your data',
      accounts: (H.accounts || []).length + ' accounts', cats: H.categories.length + ' categories', recurring: H.recurring.length + ' active', rules: H.rules.length + ' rules', income: whole(M$.expectedIncome(H.recurring)) + ' take-home a month', bank: 'Statement import for now',
      notify: unread() ? unread() + ' new' : 'Bills, budgets, monthly check', appearance: ACCENTS[LOOK.accent][0] + (LOOK.plain ? ', plain white' : ', marble'), help: 'How-to guides', new: 'Version ' + APP_VERSION, version: UI.latest ? 'Version ' + UI.latest + ' is ready' : 'Version ' + APP_VERSION + ' · check for updates'
    }[id] || '';
  }
  function ovSettings() {
    if (UI.sub) return panel(subPage(UI.sub));
    return panel({ title: 'Settings', body:
      (UI.latest ? '<button class="card row hl" data-a="update"><span class="pip"></span><div class="t"><b>Update ready</b><span>Version ' + esc(UI.latest) + ' is here. Tap to update.</span></div>' + ic('chev', 'color:var(--mu)') + '</button>' : '') +
      (unread() ? '<button class="card row hl" data-a="sub" data-v="notify"><span class="cnt static">' + unread() + '</span><div class="t"><b>' + unread() + ' new notification' + (unread() > 1 ? 's' : '') + '</b><span>' + esc(H.notices.find(function (n) { return !n.read_at; }).title) + '</span></div>' + ic('chev', 'color:var(--mu)') + '</button>' : '') +
      SETTINGS.map(function (s) { return '<div class="sec"><h2>' + s[0] + '</h2></div><div class="card">' + s[1].map(function (r) { return '<button class="row" data-a="sub" data-v="' + r[0] + '"><div class="ico">' + ic(r[2]) + '</div><div class="t"><b>' + r[1] + '</b><span>' + esc(subText(r[0])) + '</span></div>' + ic('chev', 'color:var(--mu);width:18px;height:18px') + '</button>'; }).join('') + '</div>'; }).join('') +
      '<button class="btn d" style="margin-top:10px" data-a="signout">' + ic('out') + 'Sign out</button>' +
      (DEMO ? '<div class="grid2"><button class="btn s" data-a="sampledata">Load sample numbers</button><button class="btn s" data-a="reset">Start blank</button></div>' : '') +
      '<p class="note">Ch-Ching ' + APP_VERSION + (DEMO ? ' · demo mode' : ' · signed in as ' + esc(me())) + '</p>' });
  }
  // Leaving or deleting the household. Deleting asks for the word DELETE so it can't happen by accident.
  function leavePage() {
    if (DEMO) return '<div class="card pad"><p class="mu" style="margin:0">Leaving or deleting the household comes with your account.</p></div>';
    var mine = H.members.find(function (m) { return Cloud.user && m.user_id === Cloud.user.id; }) || {}, alone = H.members.length <= 1;
    return '<div class="card pad stack"><h2>Leave the household</h2><p class="mu" style="margin:0">' + (alone ? 'You are the only member, so leaving deletes the household and all its data.' : 'You stop seeing this budget. It stays for ' + esc(H.members.filter(function (m) { return m !== mine; }).map(function (m) { return m.name || 'your spouse'; }).join(', ')) + (mine.role === 'owner' ? ', who becomes the owner.' : '.')) + '</p>' +
      '<button class="btn d" data-a="leavehh">' + (UI.confirmLeave ? 'Tap again to leave' : 'Leave the household') + '</button></div>' +
      (mine.role === 'owner' ? '<div class="card pad stack"><h2>Delete the household</h2><p class="mu" style="margin:0">Deletes the budget and everything in it for every member: entries, bills, accounts, categories, plans and statement checks. This can\u2019t be undone. Download your data first if you want a copy.</p>' +
        '<label class="fld"><span class="lab">Type DELETE to confirm</span><input id="delhh-word" autocapitalize="characters" autocomplete="off"></label><button class="btn d" data-a="delhh">Delete the household and all its data</button></div>' : '');
  }
  function privacyPage() {
    var c = UI.consent, ag = c && c.agreed;
    return '<div class="card pad stack"><h2>Privacy Policy</h2><p class="mu" style="margin:0">' + (DEMO ? 'Version ' + POLICY_VERSION + '.' : ag ? 'You agreed to version ' + esc(ag.version) + ' on ' + esc(new Date(ag.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })) + '.' : 'Version ' + POLICY_VERSION + '.') + '</p>' +
      '<a class="btn s" href="privacy.html">' + ic('file') + 'Read the Privacy Policy</a></div>' +
      '<div class="card pad stack"><h2>Download your data</h2><p class="mu" style="margin:0">A copy of everything in your household: entries, bills, accounts, categories, plans, statement checks and notifications. Entries opens in a spreadsheet. Everything is a full backup file.</p>' +
      '<div class="grid2"><button class="btn s" data-a="export" data-v="csv">' + ic('down') + 'Entries</button><button class="btn s" data-a="export" data-v="json">' + ic('down') + 'Everything</button></div></div>' +
      '<div class="card"><button class="row" data-a="sub" data-v="security"><div class="ico">' + ic('lock') + '</div><div class="t"><b>Delete my account</b><span>In Sign-In And Security</span></div>' + ic('chev', 'color:var(--mu)') + '</button>' +
      '<a class="row" href="mailto:' + CONTACT + '?subject=Ch-Ching%20privacy"><div class="ico">' + ic('help') + '</div><div class="t"><b>Questions about your data</b><span>' + CONTACT + '</span></div></a></div>';
  }
  // ---------- download your data ----------
  function exportData(kind) {
    var stamp = M$.ymd(today()), name, text, type;
    if (kind === 'csv') {
      var q = function (v) { v = v == null ? '' : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var rows = H.entries.slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (e) {
        return [e.date, e.name, e.cat === 'xfer' ? 'Move' : e.amt < 0 ? 'Expense' : 'Income', Math.abs(e.amt).toFixed(2), e.cat === 'xfer' && e.to ? 'Move to ' + acctName(e.to) : catName(e.cat), e.acct ? acctName(e.acct) : '', e.who, e.note].map(q).join(',');
      });
      text = ['Date,Description,Type,Amount,Category,Account,Who,Note'].concat(rows).join('\r\n'); name = 'ch-ching-entries-' + stamp + '.csv'; type = 'text/csv';
    } else {
      var out = { exported_at: new Date().toISOString(), app_version: APP_VERSION, policy_version: POLICY_VERSION, account: DEMO ? null : { email: Cloud.user.email, name: me() } };
      ['household', 'members', 'accounts', 'categories', 'entries', 'recurring', 'rules', 'plans', 'reconciliations', 'notices'].forEach(function (k) { out[k === 'notices' ? 'notifications' : k] = H[k]; });
      if (UI.consent && UI.consent.agreed) out.privacy_agreement = UI.consent.agreed;
      text = JSON.stringify(out, null, 2); name = 'ch-ching-data-' + stamp + '.json'; type = 'application/json';
    }
    var file = typeof File === 'function' ? new File([text], name, { type: type }) : null;
    // On a phone the share sheet saves to Files; elsewhere it downloads.
    if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|Android/.test(navigator.userAgent)) {
      navigator.share({ files: [file], title: name }).catch(function () { /* closed the sheet */ }); return;
    }
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Downloaded ' + name);
  }
  function toggleRow(a, v, title, sub, on) { return '<button class="row" data-a="' + a + '" data-v="' + v + '"><div class="t"><b>' + title + '</b><span>' + sub + '</span></div><span class="tog' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '"></span></button>'; }
  function subPage(id) {
    var name = SETTINGS.reduce(function (a, s) { return a.concat(s[1]); }, []).find(function (r) { return r[0] === id; })[1], body = '';
    if (id === 'appearance') body = '<div class="card pad stack"><h2>Accent color</h2><div class="sw-row">' + ACCENTS.map(function (a, i) { return '<button class="sw' + (LOOK.accent === i ? ' on' : '') + '" style="background:' + a[1] + '" data-a="accent" data-v="' + i + '" aria-label="' + a[0] + '"></button>'; }).join('') + '</div><span class="lab">' + ACCENTS[LOOK.accent][0] + '</span></div><div class="card">' + toggleRow('plain', '', 'Marble background', 'White marble with fine black veins', !LOOK.plain) + '</div>';
    else if (id === 'profile') body = '<div class="card pad stack"><label class="fld"><span class="lab">Your name</span><input id="pf-name" value="' + esc(me()) + '"' + (DEMO ? ' disabled' : '') + '></label>' + (DEMO ? '<p class="mu" style="margin:0">Profiles come with your account.</p>' : '<p class="mu" style="margin:0">' + esc(Cloud.user.email) + '</p><button class="btn p" data-a="saveprofile">Save</button>') + '</div>';
    else if (id === 'household') body = '<label class="fld"><span class="lab">Household name</span><input id="hh-rename" value="' + esc(H.household.name) + '"></label><button class="btn s" data-a="renamehh">Save name</button>' +
      '<div class="sec"><h2>Members</h2></div><div class="card">' + H.members.map(function (m) { return '<div class="row"><div class="ico">' + ic('user') + '</div><div class="t"><b>' + esc(m.name || 'Member') + '</b><span>' + (m.role === 'owner' ? 'Owner' : 'Member') + '</span></div></div>'; }).join('') + '</div>' +
      '<div class="card pad stack"><h2>Invite your spouse</h2><p class="mu" style="margin:0">They create their own account, then enter this code. Codes work once and last 14 days.</p>' + (UI.invite ? '<div class="code">' + esc(UI.invite) + '</div><button class="btn s" data-a="copy" data-v="' + esc(UI.invite) + '">Copy code</button>' : '<button class="btn p" data-a="invite">Make an invite code</button>') + '</div>' + leavePage();
    else if (id === 'security') body = DEMO ? '<div class="card pad"><p class="mu" style="margin:0">Password and account options come with your account.</p></div>' : '<div class="card pad stack"><label class="fld"><span class="lab">New password</span><input id="sec-pw" type="password" minlength="8" autocomplete="new-password"></label><button class="btn p" data-a="newpw">Change password</button></div><div class="card pad stack"><h2>Delete my account</h2><p class="mu" style="margin:0">Removes your sign-in and everything that is only yours. If your spouse is still in the household, the budget stays for them. If you are the last one, the household and all its data are deleted too.</p><button class="btn d" data-a="delacct">' + (UI.confirmDel ? 'Tap again to delete for good' : 'Delete my account') + '</button></div>';
    else if (id === 'accounts') { var bl = M$.balances(hh()); body = '<p class="mu" style="margin:0">Where your money sits. Expenses come out of one and income goes into one, so each balance stays current.</p><div class="card">' + (accts().length ? accts().map(function (a) { return acctRow(a, bl[a.id] || 0); }).join('') : '<p class="empty">No accounts yet.</p>') + '</div><button class="btn p" data-a="acct" data-v="">' + ic('plus') + 'Add an account</button>'; }
    else if (id === 'cats') body = '<div class="card">' + sortedCats().map(function (c) { return '<button class="row" data-a="cat" data-v="' + esc(c.id) + '"><div class="t"><b>' + esc(c.name) + '</b><span>' + esc(M$.ruleText(c)) + '</span></div>' + ic('chev', 'color:var(--mu)') + '</button>'; }).join('') + '</div><button class="btn p" data-a="cat" data-v="">' + ic('plus') + 'Add a category</button>';
    else if (id === 'recurring') body = '<div class="card">' + (H.recurring.length ? '' : '<p class="empty">Nothing recurring yet. Add a paycheck or a bill.</p>') + H.recurring.map(function (r) { return '<button class="row" data-a="rec" data-v="' + esc(r.id) + '"><div class="t"><b>' + esc(r.name) + '</b><span>' + M$.EVERY[r.every] + ' · ' + sgn(r.amt, false) + '</span></div>' + ic('chev', 'color:var(--mu)') + '</button>'; }).join('') + '</div><button class="btn p" data-a="rec" data-v="">' + ic('plus') + 'Add income or a bill</button>';
    else if (id === 'rules') body = '<p class="mu" style="margin:0">When a statement line contains these words, it files into the category by itself. Add one from any imported line with "Remember this".</p><div class="card">' + (H.rules.length ? H.rules.map(function (r) { return '<div class="row"><div class="t"><b>' + esc(r.match) + '</b><span>' + esc(catName(r.cat)) + '</span></div><button class="chip" data-a="delrule" data-v="' + esc(r.id) + '">Remove</button></div>'; }).join('') : '<p class="empty">No rules yet.</p>') + '</div>';
    else if (id === 'income') body = '<div class="card pad stack"><div class="spread" style="margin:0"><span>Take-home pay (from recurring income)</span><b>' + whole(M$.expectedIncome(H.recurring)) + '</b></div><div class="spread" style="margin:0"><span>Bills total (from recurring bills)</span><b>' + whole(M$.billsTotal(H.recurring)) + '</b></div><label class="fld"><span class="lab">Gross income a month, before taxes</span><input id="gross" inputmode="decimal" value="' + esc(H.household.gross || '') + '"></label><button class="btn p" data-a="savegross">Save</button></div><p class="note" style="text-align:left">Formulas use these values. Take-home pay and bills update when you change recurring items.</p>';
    else if (id === 'bank') body = '<div class="card pad stack"><p style="margin:0">Each month, download your transactions from Resource Bank online banking as a CSV file and import them. Ch-Ching matches every line to what you logged and adds the rest.</p><p class="mu" style="margin:0">Linking the bank directly is planned for later, once we confirm a read-only service covers Resource Bank.</p><button class="btn s" data-a="ov" data-v="import">' + ic('up') + 'Import a statement</button></div>';
    else if (id === 'version') body = '<div class="card pad stack" style="align-items:center;text-align:center"><span class="lab">This phone has</span><div class="big" style="font-size:40px">' + APP_VERSION + '</div>' +
      (UI.latest ? '<p class="msg" style="margin:0">Version ' + esc(UI.latest) + ' is ready.</p><button class="btn p" data-a="update">' + ic('down') + 'Update to ' + esc(UI.latest) + '</button>' :
        '<p class="mu" style="margin:0">' + (UI.checked ? 'You have the newest version. Checked ' + esc(UI.checked) + '.' : 'Tap below to see if there is a newer one.') + '</p><button class="btn s" data-a="checkupd"' + (UI.checking ? ' disabled' : '') + '>' + (UI.checking ? 'Checking…' : 'Check for updates') + '</button>') +
      '</div><div class="card"><button class="row" data-a="update"><div class="ico">' + ic('repeat') + '</div><div class="t"><b>Reload the app</b><span>Clears the saved copy and loads the newest files. Your numbers stay.</span></div>' + ic('chev', 'color:var(--mu)') + '</button><button class="row" data-a="sub" data-v="new"><div class="ico">' + ic('star') + '</div><div class="t"><b>What\u2019s New</b><span>What changed in each version</span></div>' + ic('chev', 'color:var(--mu)') + '</button></div>' +
      '<p class="note" style="margin:0">You can also pull down on any tab to check.</p>';
    else if (id === 'notify') body = notifyPage();
    else if (id === 'privacy') body = privacyPage();
    else if (id === 'help') body = '<div class="card">' + HELP.map(function (h, i) { return '<details class="row col"><summary><b>' + h[0] + '</b></summary><p class="mu" style="margin:8px 0 0">' + h[1] + '</p></details>'; }).join('') + '</div>';
    else if (id === 'new') body = WHATS_NEW.map(function (w) { return '<div class="card pad"><b>Version ' + w[0] + '</b><ul class="mu" style="margin:8px 0 0;padding-left:20px">' + w[1].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>'; }).join('');
    return { title: name, back: ['sub', ''], body: body };
  }
  var HELP = [
    ['Log an expense in two taps', 'On Home, tap a Quick log chip, type the amount and tap Save. Use "Log expense or income" for anything else. Tap any entry later to change or delete it.'],
    ['Save up for Christmas or birthdays', 'Budget > Saving Up > Add. Type what it costs, how often it comes and the next date. Ch-Ching shows how much to set aside each month; tap Use to take its number. Log the gifts in that category when the time comes: they come out of what you saved, not that month\u2019s budget.'],
    ['Set a budget with a formula', 'On the Budget tab, tap a category and pick Formula. Tap values like Take-home pay and math like × to build it, then a number as a % or $. The result updates as you go.'],
    ['Do the monthly statement check', 'Early each month, download last month\u2019s transactions from online banking as CSV. Tap Import, choose the file, pick categories for anything new, and finish. The month is marked done.'],
    ['See next month before it happens', 'Tap "Project next month" on Home. It counts your recurring paychecks and bills exactly, and estimates the rest from this month\u2019s pace or your 3-month average.'],
    ['Check if you can afford something', 'Reports > Can we afford it? Enter what it costs, when you need it and what is saved. It adds your projected monthly surplus until that date and shows whether you get there.'],
    ['Get notifications and the badge', 'On iPhone, open Ch-Ching from its Home Screen icon first. Then Settings > Notifications > Turn on. The number on the icon is how many notifications you haven\u2019t opened.'],
    ['Add your accounts', 'Home > Accounts > Add. Name it, add the bank or company, and type what is in it today. Turn on "Spend from this by default" for the account most expenses come out of. Fix a balance any time by typing the real one.'],
    ['Pay from an account, deposit into one', 'When you log an expense, pick which account it comes out of. Income goes into the account you pick. Paychecks set up under recurring land in their account by themselves on payday. Use Move money for an ATM withdrawal or a transfer to savings.'],
    ['Bills you pay yourself', 'Edit a recurring bill and choose "I pay it". Add the earliest date you can pay, a reminder date and the date late fees start. It shows under Bills to pay on Home, and you get notifications on those days. Tap Pay when it is paid.'],
    ['Save up for a bill every 3 months', 'Edit the bill, set How often to Every 3 months and turn on Save up for it. Choose how much to set aside each month. The set-aside counts in your budget every month, and when you pay the bill it comes out of what you saved. If the bill came in higher, raise the monthly amount.'],
    ['Invite your spouse', 'Settings > Household And Sharing > Make an invite code. They create their own account and enter the code.']
  ];
  function notifyPage() {
    var p = UI.prefs || { bills: true, over: true, reconcile: true, plans: true, hour: 8 }, st = UI.pushState;
    var list = (H.notices || []).slice(0, 30);
    return '<div class="card pad stack">' + (DEMO ? '<p class="mu" style="margin:0">Push notifications start once accounts are set up. Below is what the inbox will look like.</p>' :
      st === 'unsupported' ? '<p class="mu" style="margin:0">On iPhone, notifications work once Ch-Ching is opened from its Home Screen icon. In Safari tap Share, then Add to Home Screen.</p>' :
        '<div class="spread" style="margin:0"><b>Notifications on this phone</b><span class="lab">' + (st === 'on' ? 'On' : 'Off') + '</span></div><button class="btn ' + (st === 'on' ? 's' : 'p') + '" data-a="push">' + (st === 'on' ? 'Turn off' : 'Turn on notifications') + '</button>') + '</div>' +
      '<div class="sec"><h2>Tell us about</h2></div><div class="card">' + toggleRow('pref', 'bills', 'Bills', 'Your reminders, can-pay-now, due tomorrow, late fees', p.bills) + toggleRow('pref', 'over', 'Budgets at 80% and over', 'Per category, once each', p.over) + toggleRow('pref', 'reconcile', 'Monthly statement check', 'On the 1st, until it\u2019s done', p.reconcile) + toggleRow('pref', 'plans', 'Plans falling behind', '"Can we afford it?" goals', p.plans) + '</div>' +
      '<div class="sec"><h2>Inbox</h2>' + (list.length ? '<button class="link" data-a="clearnotes">Clear</button>' : '') + '</div><div class="card">' + (list.length ? list.map(function (n) { return '<div class="row"><div class="ico' + (n.kind === 'over' ? ' bad' : n.kind === 'reconcile' ? ' warn' : '') + '">' + ic({ bill: 'cal', over: 'tag', reconcile: 'up', plan: 'target' }[n.kind] || 'bell') + '</div><div class="t"><b>' + esc(n.title) + '</b><span>' + esc(n.body) + '</span></div>' + (n.read_at ? '' : '<span class="pip"></span>') + '</div>'; }).join('') : '<p class="empty">All caught up.</p>') + '</div>';
  }
  function acctChips(act, on, label, none) {
    if (!accts().length) return '';
    return '<div><div class="lab" style="margin-bottom:8px">' + label + '</div><div class="chips">' + accts().map(function (a) { return '<button class="chip' + (on === a.id ? ' on' : '') + '" data-a="' + act + '" data-v="' + esc(a.id) + '">' + esc(a.name) + '</button>'; }).join('') + (none ? '<button class="chip' + (!on ? ' on' : '') + '" data-a="' + act + '" data-v="">None</button>' : '') + '</div></div>';
  }
  function ovAdd() {
    var d = UI.draft, isInc = d.type === 'income', isMove = d.type === 'move';
    var cats = isInc ? [['inc', 'Income']] : sortedCats().map(function (c) { return [c.id, c.name]; });
    var b = d.bill ? H.recurring.find(function (r) { return r.id === d.bill.rid; }) : null;
    return panel({ sheet: true, title: b ? 'Pay ' + esc(b.name) : d.edit ? 'Edit Entry' : isMove ? 'Move Money' : isInc ? 'New Income' : 'New Expense', body:
      (b ? '<p class="mu" style="margin:0">Due ' + esc(M$.parse(d.bill.due).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })) + '. Change the amount if the bill was different this time.' + (d.fund ? ' It comes out of what you set aside for it.' : '') + '</p>' :
        '<div class="seg">' + [['expense', 'Expense'], ['income', 'Income']].concat(accts().length > 1 && !d.edit ? [['move', 'Move']] : (d.type === 'move' ? [['move', 'Move']] : [])).map(function (x) { return '<button class="' + (d.type === x[0] ? 'on' : '') + '" data-a="dtype" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>') +
      '<label style="text-align:center"><span class="lab">Amount</span><input id="d-amt" class="amtin" inputmode="decimal" placeholder="$0.00" value="' + esc(d.amt) + '"></label>' +
      (isMove ? acctChips('dacct', d.acct, 'From', false) + acctChips('dto', d.to, 'To', false) :
        acctChips('dacct', d.acct, isInc ? 'Goes into' : 'Comes out of', true)) +
      (isInc || isMove || b ? '' : '<div><div class="lab" style="margin-bottom:8px">Category</div><div class="chips">' + cats.map(function (c) { return '<button class="chip' + (d.cat === c[0] ? ' on' : '') + '" data-a="dcat" data-v="' + esc(c[0]) + '">' + esc(c[1]) + '</button>'; }).join('') + '<button class="chip" data-a="cat" data-v="">+ New</button></div></div>') +
      '<label class="fld"><span class="lab">' + (isMove ? 'What for?' : 'What was it?') + '</span><input id="d-name" placeholder="' + (isMove ? 'Cash from ATM' : isInc ? 'Paycheck' : 'Store or description') + '" value="' + esc(d.name) + '"></label>' +
      '<div class="grid2"><label class="fld"><span class="lab">Date</span><input id="d-date" type="date" value="' + esc(d.date) + '"></label><label class="fld"><span class="lab">Paid by</span><select id="d-who">' + whoList().map(function (w) { return '<option' + (d.who === w ? ' selected' : '') + '>' + esc(w) + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="fld"><span class="lab">Note</span><input id="d-note" placeholder="Optional" value="' + esc(d.note) + '"></label>' +
      (d.edit || isMove || b ? '' : '<div><div class="lab" style="margin-bottom:8px">Repeats</div><div class="chips">' + [['', 'Just once'], ['weekly', 'Weekly'], ['biweekly', 'Every 2 weeks'], ['monthly', 'Monthly']].map(function (r) { return '<button class="chip' + (d.repeat === r[0] ? ' on' : '') + '" data-a="drep" data-v="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div><p class="note" style="text-align:left;margin:8px 0 0">' + (d.repeat ? 'It goes in recurring income and bills, shows in Coming up and counts in projections.' : 'Pick a repeat to add it to recurring income and bills.') + '</p></div>') +
      '', foot: saveBar('<button class="btn p" data-a="saveentry">' + (b ? 'Mark paid' : d.edit ? 'Save changes' : isMove ? 'Move it' : d.repeat ? 'Save recurring ' + d.type : 'Save ' + d.type) + '</button>', d.edit ? '<button class="btn d" data-a="delentry">Delete</button>' : '') });
  }
  function whoList() { var l = H.members.map(function (m) { return m.name; }).filter(Boolean); if (!l.length) l = [me()]; return l.concat(['Joint', 'Auto-pay', 'Bank']); }
  function ovRec() {
    var r = UI.rec;
    return panel({ title: r.id ? 'Edit ' + (r.kind === 'income' ? 'Income' : 'Bill') : 'New ' + (r.kind === 'income' ? 'Income' : 'Bill'), body:
      '<div class="seg">' + [['bill', 'Bill'], ['income', 'Income']].map(function (x) { return '<button class="' + (r.kind === x[0] ? 'on' : '') + '" data-a="rkind" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<label class="fld"><span class="lab">Name</span><input id="r-name" value="' + esc(r.name) + '" placeholder="' + (r.kind === 'income' ? 'Paycheck' : 'Car insurance') + '"></label>' +
      '<div class="grid2"><label class="fld"><span class="lab">Amount</span><input id="r-amt" inputmode="decimal" value="' + esc(r.amt) + '"></label><label class="fld"><span class="lab">How often</span><select id="r-every">' + Object.keys(M$.EVERY).map(function (k) { return '<option value="' + k + '"' + (r.every === k ? ' selected' : '') + '>' + M$.EVERY[k] + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="grid2"><label class="fld"><span class="lab">Day of month</span><input id="r-day" inputmode="numeric" value="' + esc(r.day) + '"></label><label class="fld"><span class="lab">First date</span><input id="r-start" type="date" value="' + esc(r.start || '') + '"></label></div>' +
      '<p class="note" style="text-align:left;margin:0">Weekly and every-2-weeks items count from the first date. Monthly ones use the day of month. Every 3 months, every 6 months and yearly use the day of month, starting the month of the first date.</p>' +
      (r.kind === 'bill' ? '<label class="fld"><span class="lab">Category</span><select id="r-cat">' + sortedCats().map(function (c) { return '<option value="' + esc(c.id) + '"' + (r.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></label>' : '') +
      (accts().length ? '<label class="fld"><span class="lab">' + (r.kind === 'income' ? 'Goes into' : 'Paid from') + '</span><select id="r-acct"><option value="">No account</option>' + accts().map(function (a) { return '<option value="' + esc(a.id) + '"' + (r.acct === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select></label>' : '') +
      (r.kind === 'bill' ? '<div><div class="lab" style="margin-bottom:8px">How it gets paid</div><div class="seg">' + [['auto', 'Auto-pay'], ['me', 'I pay it']].map(function (x) { return '<button class="' + ((r.auto !== false) === (x[0] === 'auto') ? 'on' : '') + '" data-a="rauto" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div><p class="note" style="text-align:left;margin:8px 0 0">' + (r.auto !== false ? 'It logs itself on each due date and comes out of the account.' : 'It shows in Bills to pay on Home until you tap Pay.') + '</p></div>' : '<p class="note" style="text-align:left;margin:0">Each one logs itself on its date and goes into the account.</p>') +
      (r.kind === 'bill' && r.auto === false ? payWindow(r) : '') +
      (r.kind === 'bill' ? saveUp(r) : '') +
      '<div class="card">' + toggleRow('ractive', '', 'Active', 'Paused items are left out of Coming up and projections', r.active !== false) + '</div>' +
      '', foot: saveBar('<button class="btn p" data-a="saverec">Save</button>', r.id ? '<button class="btn d" data-a="delrec">Delete</button>' : '') });
  }
  // The pay window, shown as dates for the next due date and stored as days around every due date.
  function recDue(r) { var t = today(), n = M$.nextDate({ every: r.every, day: +r.day || 1, start: r.start || null, amt: -1 }, M$.addDays(t, -1)); return n || t; }
  function payWindow(r) {
    var due = recDue(r), dt = function (k) { return r[k] != null && r[k] !== '' ? M$.ymd(M$.addDays(due, k === 'fee_after' ? +r[k] : -r[k])) : ''; };
    return '<div class="card pad stack"><h2>Pay window</h2><p class="mu" style="margin:0;font-size:14px">For the bill due <b style="color:var(--ink)">' + due.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' }) + '</b>. The same spacing repeats every time it comes due.</p>' +
      '<label class="fld"><span class="lab">Earliest I can pay</span><input id="r-open" type="date" value="' + dt('open_before') + '"></label>' +
      '<label class="fld"><span class="lab">Remind me to pay on</span><input id="r-remind" type="date" value="' + dt('remind_before') + '"></label>' +
      '<label class="fld"><span class="lab">Late fees start on</span><input id="r-fee" type="date" value="' + dt('fee_after') + '"></label>' +
      '<p class="note" style="text-align:left;margin:0">Leave any of them blank. You also get a heads-up the day before it\u2019s due and the day before late fees.</p></div>';
  }
  function saveUp(r) {
    var k = M$.CYCLE_MONTHS[r.every] || 0, amt = num(r.amt) || 0, even = k ? Math.ceil(amt / k) : 0;
    var body = '';
    if (r.save_up) {
      var f = r.id ? M$.fund(Object.assign({}, r, { amt: -amt, set_aside: num(r.set_aside) || 0, fund_saved: num(r.fund_saved) || 0 }), H.entries, today()) : null;
      body = '<div class="grid2"><label class="fld"><span class="lab">Set aside each month</span><input id="r-aside" inputmode="decimal" value="' + esc(r.set_aside) + '" placeholder="' + (even ? '$' + even : '') + '"></label><label class="fld"><span class="lab">Saved for it so far</span><input id="r-saved" inputmode="decimal" value="' + esc(r.fund_saved_now != null ? r.fund_saved_now : '') + '" placeholder="$0"></label></div>' +
        (even ? '<p class="mu" style="margin:0;font-size:14px">' + money(amt) + ' ' + M$.EVERY[r.every].toLowerCase() + ' is about ' + money(even) + ' a month.' + (f && f.due ? ' By ' + dshort(f.due) + ' you\u2019ll have ' + money(f.willHave) + (f.short ? '. Set aside ' + money(f.suggest) + ' a month to cover it.' : ', enough to cover it.') : '') + '</p>' : '') +
        '<p class="note" style="text-align:left;margin:0">The set-aside counts against your budget every month, and stays in the account until the bill comes. When you pay it, it comes out of what you saved, not that month\u2019s budget.</p>';
    }
    return '<div class="card">' + toggleRow('rsave', '', 'Save up for it', k > 1 ? 'Put a little aside each month instead of a surprise every ' + (k === 3 ? '3 months' : k === 6 ? '6 months' : 'year') : 'Best for bills every 3 or 6 months, or yearly', !!r.save_up) + (body ? '<div class="pad stack" style="padding-top:0">' + body + '</div>' : '') + '</div>';
  }
  function ovAcct() {
    var a = UI.acct, bal = a.id ? (M$.balances(hh())[a.id] || 0) : 0;
    return panel({ title: a.id ? esc(a.name || 'Account') : 'New Account', body:
      '<label class="fld"><span class="lab">Account name</span><input id="a-name" value="' + esc(a.name) + '" placeholder="Checking, Bills savings, Cash in the safe"></label>' +
      '<label class="fld"><span class="lab">Bank or company</span><input id="a-inst" value="' + esc(a.institution) + '" placeholder="Resource Bank, Ally Bank, At home"></label>' +
      '<div><div class="lab" style="margin-bottom:8px">Type</div><div class="chips">' + Object.keys(KINDS).map(function (k) { return '<button class="chip' + (a.kind === k ? ' on' : '') + '" data-a="akind" data-v="' + k + '">' + KINDS[k] + '</button>'; }).join('') + '</div></div>' +
      '<label class="fld"><span class="lab">Balance today</span><input id="a-bal" inputmode="decimal" value="' + esc(a.bal != null ? a.bal : (a.id ? bal.toFixed(2) : '')) + '" placeholder="$2,000.00"></label>' +
      '<p class="note" style="text-align:left;margin:0">From now on it goes up and down with what you log. Type a new balance any time to line it up with the bank.</p>' +
      '<div class="card">' + toggleRow('atog', 'spend_default', 'Spend from this by default', 'New expenses come out of it unless you pick another', a.spend_default) + toggleRow('atog', 'deposit_default', 'Deposit here by default', 'New income goes into it unless you pick another', a.deposit_default) + '</div>' +
      '<div class="sec"><h2>Contact</h2></div>' +
      '<label class="fld"><span class="lab">Website</span><input id="a-web" type="url" inputmode="url" value="' + esc(a.website) + '" placeholder="https://"></label>' +
      '<div class="grid2"><label class="fld"><span class="lab">Phone</span><input id="a-phone" type="tel" value="' + esc(a.phone) + '"></label><label class="fld"><span class="lab">Email</span><input id="a-email" type="email" value="' + esc(a.email) + '"></label></div>' +
      '<label class="fld"><span class="lab">Notes</span><input id="a-notes" value="' + esc(a.notes) + '" placeholder="What it\u2019s for. Never put account numbers here."></label>' +
      (a.id && (a.website || a.phone) ? '<div class="grid2">' + (/^https?:\/\//.test(a.website) ? '<a class="btn s" href="' + esc(a.website) + '" target="_blank" rel="noopener">' + ic('out') + 'Website</a>' : '') + (a.phone ? '<a class="btn s" href="tel:' + esc(a.phone.replace(/[^\d+]/g, '')) + '">' + ic('user') + 'Call</a>' : '') + '</div>' : '') +
      '', foot: saveBar('<button class="btn p" data-a="saveacct">Save</button>', a.id ? '<button class="btn d" data-a="delacct2">' + (UI.confirmDel ? 'Tap again' : 'Delete') + '</button>' : '') });
  }
  function ovCat() {
    var c = UI.ce, ctx = M$.context(hh(), c.id ? c : null, today()), v = c.mode === 'formula' ? M$.evalFormula(c.f, ctx) : null;
    return panel({ title: c.id ? esc(c.name || 'Category') : c.mode === 'save' ? 'New Savings Goal' : 'New Category', body:
      '<label class="fld"><span class="lab">Name</span><input id="c-name" value="' + esc(c.name) + '" placeholder="For example, Kids or Date night"></label>' +
      '<div><div class="lab" style="margin-bottom:8px">How the budget is set</div><div class="seg">' + [['fixed', 'Fixed'], ['formula', 'Formula'], ['save', 'Save up']].map(function (x) { return '<button class="' + (c.mode === x[0] ? 'on' : '') + '" data-a="cmode" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      (c.mode === 'fixed' ? '<label class="fld"><span class="lab">Each month</span><input id="c-amt" inputmode="decimal" value="' + esc(c.amount || '') + '" placeholder="$0"></label>' : '') +
      (c.mode === 'save' ? saveCat(c) : '') +
      (c.mode === 'formula' ? '<div class="card pad stack"><div class="spread" style="margin:0"><h2>Formula</h2><span style="display:flex;gap:4px"><button class="chip" data-a="fundo"' + (c.f.length ? '' : ' disabled') + '>Undo</button><button class="chip" data-a="fclear">Clear</button></span></div>' +
        '<div class="fbox">' + (c.f.length ? c.f.map(function (t) { return '<span class="tok' + (t[0] === 'o' ? '' : ' v') + '">' + esc(M$.tokenText(t)) + '</span>'; }).join('') : '<span class="lab" style="font-weight:500">Tap pieces below to build it</span>') + '</div>' +
        '<div class="spread" style="margin:0"><span class="lab">This month it comes to</span><b style="font-size:26px;color:' + (v == null ? 'var(--bad)' : 'var(--ac)') + '">' + (v == null ? (c.f.length ? 'Not finished' : '—') : money(v, true)) + '</b></div>' +
        '<div class="lab" style="font-weight:500">Values</div><div class="chips">' + Object.keys(M$.VARS).map(function (k) { return '<button class="tok v" data-a="ftok" data-v="v|' + k + '" title="' + money(ctx[k], true) + '">' + M$.VARS[k] + '</button>'; }).join('') + '</div>' +
        '<div class="lab" style="font-weight:500">Math</div><div class="chips">' + ['+', '−', '×', '÷', '(', ')'].map(function (o) { return '<button class="tok" style="min-width:44px" data-a="ftok" data-v="o|' + o + '">' + o + '</button>'; }).join('') + '</div>' +
        '<div class="row" style="padding:0;border:0;gap:8px;align-items:flex-end"><label class="fld" style="flex:1"><span class="lab" style="font-weight:500">Number</span><input id="c-num" inputmode="decimal" placeholder="12"></label><button class="tok tall" data-a="fnum" data-v="%">Add as %</button><button class="tok tall" data-a="fnum" data-v="$">Add as $</button></div></div>' +
        '<p class="note" style="text-align:left;margin:0">Ideas: (Take-home pay − Bills total) × 5% for fun money. Avg of 3 months for utilities. $50 × 6 for gifts.</p>' : '') +
      '<div class="card">' + toggleRow('ctog', 'roll', 'Carry leftover to next month', 'Unspent money stays in this category', c.roll) + toggleRow('ctog', 'warn', 'Warn us at 80%', 'Both phones get a heads up', c.warn) + '</div>' +
      '', foot: saveBar('<button class="btn p" data-a="savecat">Save</button>', c.id ? '<button class="btn d" data-a="delcat">Delete</button>' : '') });
  }
  // Saving up in a category: what it costs, how often, the next date, what's saved, and what to set aside a month.
  function saveCat(c) {
    var t = today();
    if (c.saved_now == null) { var sv = c.id ? M$.catFund(H.categories.find(function (x) { return x.id === c.id; }) || c, H.entries, t).saved : ''; c.saved_now = sv === '' ? '' : (sv % 1 ? sv.toFixed(2) : String(sv)); }
    var probe = Object.assign({}, c, { saved: num(c.saved_now) || 0, saved_as_of: M$.ymd(t) }), f = M$.catFund(probe, H.entries, t);
    var every = c.every || 'yearly', amt = +c.amount || 0;
    var line = !f.goal ? 'Type what it costs to see how much to set aside.' : f.due ?
      (f.monthsLeft ? f.monthsLeft + (f.monthsLeft === 1 ? ' month' : ' months') + ' until ' + f.due.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '. ' : 'It\u2019s this month. ') +
        (amt ? 'Setting aside ' + money(amt) + ' a month, you\u2019ll have ' + money(f.willHave) + (f.short ? ', ' + money(f.short) + ' short.' : ', enough to cover it.') : 'Set aside ' + money(f.suggest) + ' a month to have it all by then.') :
      'Add the date to get the exact monthly amount. Spread evenly, it\u2019s about ' + money(f.even) + ' a month.';
    return '<div class="card pad stack"><h2>Saving Up</h2><p class="mu" style="margin:0;font-size:14px">For things that don\u2019t come every month, like Christmas or birthdays. A little is set aside each month, and spending here comes out of what\u2019s saved, not that month\u2019s budget.</p>' +
      '<div class="grid2"><label class="fld"><span class="lab">It costs about</span><input id="c-goal" inputmode="decimal" value="' + esc(c.goal || '') + '" placeholder="$1,200"></label><label class="fld"><span class="lab">How often</span><select id="c-every">' + [['yearly', 'Every year'], ['semiannual', 'Every 6 months'], ['quarterly', 'Every 3 months'], ['once', 'Just once']].map(function (o) { return '<option value="' + o[0] + '"' + (every === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="grid2"><label class="fld"><span class="lab">Next date</span><input id="c-due" type="date" value="' + esc(c.due || '') + '"></label><label class="fld"><span class="lab">Saved so far</span><input id="c-saved" inputmode="decimal" value="' + esc(c.saved_now) + '" placeholder="$0"></label></div>' +
      '<label class="fld"><span class="lab">Set aside each month</span><input id="c-amt" inputmode="decimal" value="' + esc(c.amount || '') + '" placeholder="' + (f.suggest ? '$' + f.suggest : '$0') + '"></label>' +
      (f.suggest && f.suggest !== amt ? '<button class="chip" style="align-self:flex-start" data-a="csuggest" data-v="' + f.suggest + '">Use ' + money(f.suggest) + ' a month</button>' : '') +
      '<p class="mu" style="margin:0;font-size:14px">' + line + '</p></div>';
  }
  function ovProj() {
    var t = today(), p = M$.project(hh(), t, UI.proj, 1), cur = M$.monthSummary(hh(), t);
    return panel({ title: 'Next Month', body:
      '<div class="seg">' + [['avg3', '3-month average'], ['pace', 'This month\u2019s pace']].map(function (x) { return '<button class="' + (UI.proj === x[0] ? 'on' : '') + '" data-a="projm" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<div class="card pad"><div class="lab">' + MONL[p.month.getMonth()] + ' ' + p.month.getFullYear() + ', projected</div><div class="big ' + (p.net >= 0 ? 'pos' : 'neg') + '" style="margin-top:6px">' + (p.net >= 0 ? '+' : '') + whole(p.net) + '</div><div class="mu">' + (p.net >= 0 ? 'left over after everything' : 'more going out than coming in') + '</div>' +
      '<div class="grid2" style="margin-top:14px"><div class="stat inset"><span>Coming in</span><b>' + whole(p.income) + '</b></div><div class="stat inset"><span>Going out</span><b>' + whole(p.spend) + '</b></div></div></div>' +
      '<div class="sec"><h2>By category</h2><span class="lab">vs. budget</span></div><div class="card">' + p.cats.map(function (x) { return '<div class="row"><div class="t"><b>' + esc(x.cat.name) + '</b><span>' + (x.bills ? whole(x.bills) + ' in bills · ' : '') + 'budget ' + whole(x.budget) + '</span></div><div class="amt' + (x.over ? ' neg' : '') + '">' + whole(x.projected) + '</div></div>'; }).join('') + '</div>' +
      (p.lines.length ? '<div class="sec"><h2>Recurring, counted exactly</h2></div><div class="card">' + p.lines.map(function (l) { return '<div class="row"><div class="t"><b>' + esc(l.name) + '</b><span>' + l.times + (l.times > 1 ? ' times' : ' time') + '</span></div><div class="amt' + (l.amt > 0 ? ' pos' : '') + '">' + sgn(l.amt, false) + '</div></div>'; }).join('') + '</div>' : '') +
      '<p class="note" style="text-align:left">' + (UI.proj === 'pace' ? 'Day-to-day spending is this month\u2019s spending so far (' + whole(cur.spent) + '), less bills already paid, stretched to a full month.' : 'Day-to-day spending is each category\u2019s average over the last 3 months, less its recurring bills.') + ' Paychecks and bills are counted on the dates they land.</p>' });
  }
  function ovPlan() {
    var p = UI.plan, a = M$.afford(hh(), { cost: num(p.cost) || 0, by: p.by, saved: num(p.saved) || 0 }, today());
    var ready = num(p.cost) > 0 && p.by;
    return panel({ title: 'Can We Afford It?', body:
      '<p class="mu" style="margin:0">See where you\u2019ll be on a date if you keep going like this.</p>' +
      '<label class="fld"><span class="lab">What is it?</span><input id="pl-name" value="' + esc(p.name) + '" placeholder="New furnace, vacation, truck"></label>' +
      '<div class="grid2"><label class="fld"><span class="lab">It costs</span><input id="pl-cost" inputmode="decimal" value="' + esc(p.cost) + '" placeholder="$6,500"></label><label class="fld"><span class="lab">We need it by</span><input id="pl-by" type="date" value="' + esc(p.by) + '"></label></div>' +
      '<label class="fld"><span class="lab">Already saved toward it</span><input id="pl-saved" inputmode="decimal" value="' + esc(p.saved) + '" placeholder="$0"></label>' +
      '<button class="btn s" data-a="plancalc">Work it out</button>' +
      (ready ? '<div class="card pad stack ' + (a.ok ? 'good' : 'short') + '"><div class="lab">' + (a.ok ? 'Yes, on track' : 'Not yet at this rate') + '</div><div class="big ' + (a.ok ? 'pos' : 'neg') + '">' + (a.ok ? '+' + whole(a.extra) : '−' + whole(a.short)) + '</div><div class="mu" style="margin-top:-8px">' + (a.ok ? 'to spare on ' : 'short on ') + M$.parse(p.by).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '</div>' +
        '<div class="calc"><div><span>Saved now</span><b>' + whole(a.saved) + '</b></div><div><span>+ Projected income a month</span><b>' + whole(a.income) + '</b></div><div><span>− Projected spending a month</span><b>' + whole(a.spend) + '</b></div><div><span>× Months left</span><b>' + a.months + '</b></div><div class="tot"><span>= You\u2019ll have</span><b>' + whole(a.willHave) + '</b></div><div><span>It costs</span><b>' + whole(a.cost) + '</b></div></div>' +
        '<p class="mu" style="margin:0;font-size:14px">' + (a.ok ? 'Keeping ' + whole(a.perMonth) + ' a month aside gets you there.' : 'Setting aside ' + whole(a.perMonth) + ' a month would cover it. Your projected surplus is ' + whole(a.surplus) + '.') + '</p></div>' : '') +
      '<p class="note" style="text-align:left;margin:0">Projected income and spending use your recurring items and 3-month averages, the same as Project next month.</p>', foot: saveBar('<button class="btn p" data-a="saveplan"' + (ready ? '' : ' disabled') + '>' + (p.id ? 'Save plan' : 'Save as a plan') + '</button>', p.id ? '<button class="btn d" data-a="delplan">Delete</button>' : '') });
  }
  function ovImport() {
    var im = UI.imp, body = '', foot = '';
    var steps = '<div class="steps">' + ['Pick file', 'Review', 'Done'].map(function (l, i) { return '<div><div class="track" style="height:4px"><div class="fill" style="width:' + (im.step > i ? 100 : 0) + '%"></div></div><span>' + l + '</span></div>'; }).join('') + '</div>';
    if (im.step === 1) body = '<p class="mu" style="margin:0">Download your transactions from Resource Bank online banking as a CSV file, then add it here. Ch-Ching matches each line to what you logged and adds the rest.</p>' +
      (accts().length ? '<label class="fld"><span class="lab">Statement for</span><select id="imp-acct">' + accts().map(function (a) { return '<option value="' + esc(a.id) + '"' + (im.acct === a.id ? ' selected' : '') + '>' + esc(a.name) + (a.institution ? ' · ' + esc(a.institution) : '') + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="drop" for="file">' + ic('file', 'width:30px;height:30px;color:var(--ac)') + '<b>Choose a CSV file</b><span class="lab" style="font-weight:500">Columns like Date, Description, Amount</span><input id="file" type="file" accept=".csv,.txt,text/csv"></label>' +
      (im.err ? '<p class="msg err">' + esc(im.err) + '</p>' : '') + (DEMO ? '<button class="btn s" data-a="sample">Try it with a sample statement</button>' : '') +
      '<div class="card pad mu" style="font-size:14px"><b style="color:var(--ink)">Same file twice is fine.</b> Lines already in Ch-Ching are matched, not added again. Excel and PDF statements will be added once we see your bank\u2019s format.</div>';
    else if (im.step === 2) {
      var n = function (s) { return im.rows.filter(function (r) { return r.status === s; }).length; }, add = im.rows.filter(function (r) { return r.status !== 'match'; }).length;
      body = '<div class="card row"><div class="t"><b>' + esc(im.file) + '</b><span>' + im.rows.length + ' transactions · ' + esc(monthLabel(im.month)) + '</span></div></div>' +
        '<div class="grid3"><div class="card stat"><b class="pos">' + n('match') + '</b><span>Match your entries</span></div><div class="card stat"><b>' + n('new') + '</b><span>New, will be added</span></div><div class="card stat"><b style="color:var(--warn)">' + n('review') + '</b><span>Need a category</span></div></div>' +
        '<div class="card">' + im.rows.map(function (r, i) {
          return '<div class="row wrap"><div class="t"><b style="font-size:14px">' + esc(r.name) + '</b><span class="' + (r.status === 'match' ? 'pos' : r.status === 'review' ? 'warn-t' : '') + '">' + (r.status === 'match' ? 'Matches \u201c' + esc(r.label) + '\u201d' : r.status === 'review' ? 'New · pick a category' : 'New · ' + esc(catName(r.cat)) + (r.byRule ? ' by rule' : '')) + ' · ' + MON[M$.parse(r.date).getMonth()] + ' ' + M$.parse(r.date).getDate() + '</span></div><div class="amt">' + sgn(r.amt) + '</div>' +
            (r.status !== 'match' && r.amt < 0 ? '<div class="pick"><select class="chip" data-c="impcat" data-i="' + i + '" aria-label="Category for ' + esc(r.name) + '"><option value="">' + (r.cat ? 'Change category…' : 'Pick a category…') + '</option>' + sortedCats().map(function (c) { return '<option value="' + esc(c.id) + '"' + (r.cat === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select>' + (r.cat && !r.byRule ? '<button class="chip' + (r.remember ? ' on' : '') + '" data-a="remember" data-v="' + i + '">Remember this</button>' : '') + '</div>' : '') + '</div>';
        }).join('') + '</div>'; foot = '<button class="btn p" data-a="impgo">Add ' + add + (add === 1 ? ' entry' : ' entries') + ' and finish</button>';
    } else {
      body = '<div class="done">' + '<div class="tick">' + ic('check', 'width:38px;height:38px') + '</div><h1 style="margin:0;font-size:26px">' + esc(monthLabel(im.month)) + ' reconciled</h1><p class="mu" style="margin:0">' + im.rows.length + ' of ' + im.rows.length + ' statement lines accounted for.</p></div>' +
      '<div class="card"><div class="row"><span class="t">Matched to your entries</span><b>' + im.matched + '</b></div><div class="row"><span class="t">Added from the statement</span><b>' + im.added + '</b></div><div class="row"><span class="t">Still need a category</span><b style="color:var(--warn)">' + im.left + '</b></div>' + (im.unmatched ? '<div class="row"><span class="t">Your entries not on the statement</span><b>' + im.unmatched + '</b></div>' : '') + '</div>'; foot = '<button class="btn p" data-a="impdone">See expenses</button>';
    }
    return panel({ title: 'Import Statement', top: steps, body: body, foot: foot });
  }
  function monthLabel(k) { var p = String(k).split('-'); return MONL[+p[1] - 1] + ' ' + p[0]; }

  // ---------- draw ----------
  var lastTab = null, lastOv = null;
  function render() {
    var a = ACCENTS[LOOK.accent] || ACCENTS[0];
    document.documentElement.style.setProperty('--ac', a[1]); document.documentElement.style.setProperty('--acs', a[2]);
    document.body.classList.toggle('plain', !!LOOK.plain);
    var main = $('main'), st = main ? main.scrollTop : 0;
    var app = $('#app');
    if (UI.screen === 'loading') app.innerHTML = '<div class="login"><div class="brand">' + bigMark() + '' + wordmark() + '<p>Loading…</p></div></div>';
    else if (UI.screen === 'login') app.innerHTML = login();
    else if (UI.screen === 'setup') app.innerHTML = setup();
    else if (UI.screen === 'consent') app.innerHTML = consentScreen();
    else app.innerHTML = head() + '<main id="main"><div class="mi">' + syncCard() + { home: home, budget: budget, expenses: expenses, reports: reports }[UI.tab]() + '</div></main>' + navBar();
    if (lastTab === UI.tab && $('main')) $('main').scrollTop = st;
    lastTab = UI.tab;
    var L = $('#layer'), pp = L.querySelector('.pb'), pst = pp ? pp.scrollTop : 0, key = UI.ov + (UI.sub || '');
    L.innerHTML = UI.screen !== 'app' ? '' : ({ search: ovSearch, settings: ovSettings, add: ovAdd, cat: ovCat, import: ovImport, proj: ovProj, plan: ovPlan, rec: ovRec, acct: ovAcct }[UI.ov] || function () { return ''; })();
    if (key === lastOv && L.querySelector('.pb')) L.querySelector('.pb').scrollTop = pst;
    focusDialog(key !== lastOv);
    lastOv = key;
    if (UI.toast) L.insertAdjacentHTML('beforeend', '<div class="toast" role="status">' + esc(UI.toast) + '</div>');
    badge();
  }
  // Changes the server turned down, with a way to try again. Shown at the top of every tab until dealt with.
  function syncCard() {
    var f = DEMO ? [] : Cloud.failed(); if (!f.length) return '';
    return '<div class="card pad stack hl" role="alert"><b>' + f.length + (f.length > 1 ? ' changes' : ' change') + ' didn\u2019t save</b><span class="mu" style="font-size:14px">The server turned ' + (f.length > 1 ? 'them' : 'it') + ' down: ' + esc(f[f.length - 1].error) + '. ' + (f.length > 1 ? 'They are' : 'It is') + ' kept on this phone until you choose.</span>' +
      '<div class="grid2"><button class="btn p" data-a="syncretry">Try again</button><button class="btn s" data-a="syncdiscard">' + (UI.confirmDiscard ? 'Tap again to discard' : 'Discard') + '</button></div></div>';
  }
  // Dialogs: focus moves to the title when one opens, the page behind can't be reached, and focus goes back after.
  var opener = null;
  function focusDialog(changed) {
    var dlg = $('#layer .panel'), app = $('#app');
    if (app) app.inert = !!dlg;
    if (!changed) return;
    if (dlg) {
      var h = dlg.querySelector('.ph h1'); if (h) { h.id = 'dlg-title'; dlg.setAttribute('aria-labelledby', 'dlg-title'); h.tabIndex = -1; }
      if (!dlg.contains(document.activeElement) && h && !(UI.ov === 'search')) h.focus({ preventScroll: true });
    } else if (opener) {
      var back = document.querySelector('#app [data-a="' + opener[0] + '"]' + (opener[1] ? '[data-v="' + opener[1].replace(/"/g, '') + '"]' : ''));
      if (back) back.focus({ preventScroll: true }); opener = null;
    }
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') return; var dlg = $('#layer .panel'); if (!dlg) return;
    var f = [].slice.call(dlg.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select, textarea, summary, [tabindex="0"]')).filter(function (x) { return x.offsetParent !== null; });
    if (!f.length) return; var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || !dlg.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !dlg.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  });
  var tt;
  function toast(m) { UI.toast = m; render(); clearTimeout(tt); tt = setTimeout(function () { UI.toast = null; render(); }, 2600); }
  function set(o) { Object.assign(UI, o); render(); }
  var val = function (id) { var e = document.getElementById(id); return e ? e.value : null; };
  function readDraft() { var d = UI.draft; if (!d || val('d-amt') == null) return; d.amt = val('d-amt'); d.name = val('d-name'); d.date = val('d-date'); d.who = val('d-who'); d.note = val('d-note'); }
  function readCat() {
    var c = UI.ce; if (!c || val('c-name') == null) return; c.name = val('c-name');
    if (val('c-amt') != null) c.amount = num(val('c-amt')) || 0; if (val('c-goal') != null) c.goal = num(val('c-goal')) || 0;
    if (val('c-every') != null) c.every = val('c-every'); if (val('c-due') != null) c.due = val('c-due') || null; if (val('c-saved') != null) c.saved_now = val('c-saved');
  }
  function readRec() {
    var r = UI.rec; if (!r || val('r-name') == null) return;
    var due = recDue(r); // the window dates were shown for the due date before this edit
    r.name = val('r-name'); r.amt = val('r-amt'); r.every = val('r-every'); r.day = val('r-day'); r.start = val('r-start');
    if (val('r-cat') != null) r.cat = val('r-cat'); if (val('r-acct') != null) r.acct = val('r-acct') || null;
    var gap = function (id, after) { var v = val(id); if (v == null) return undefined; if (!v) return null; var n = Math.round((M$.parse(v) - due) / 864e5); return after ? n : -n; };
    var o = gap('r-open'), m = gap('r-remind'), f = gap('r-fee', true);
    if (o !== undefined) r.open_before = o; if (m !== undefined) r.remind_before = m; if (f !== undefined) r.fee_after = f;
    if (val('r-aside') != null) r.set_aside = val('r-aside'); if (val('r-saved') != null) r.fund_saved_now = val('r-saved');
  }
  function readAcct() { var a = UI.acct; if (!a || val('a-name') == null) return; a.name = val('a-name'); a.institution = val('a-inst'); a.bal = val('a-bal'); a.website = val('a-web'); a.phone = val('a-phone'); a.email = val('a-email'); a.notes = val('a-notes'); }
  function readPlan() { var p = UI.plan; if (!p || val('pl-name') == null) return; p.name = val('pl-name'); p.cost = val('pl-cost'); p.by = val('pl-by'); p.saved = val('pl-saved'); }
  function newDraft(o) { return Object.assign({ type: 'expense', amt: '', cat: (sortedCats()[0] || {}).id || null, acct: defAcct(o && o.type === 'income' ? 'deposit' : 'spend'), to: null, name: '', date: M$.ymd(today()), who: whoList()[0], note: '', repeat: '' }, o); }
  // Where to go when an editor opened from another screen closes.
  function back() { return UI.returnTo || null; }

  var A = {
    tab: function (v) { set({ tab: v, ov: null, bar: null }); },
    ov: function (v) {
      if (v === 'import') UI.imp = { step: 1, acct: defAcct('spend') };
      set({ ov: v, sub: null, returnTo: null });
      if (v === 'search') setTimeout(function () { var q = $('#q'); if (q) q.focus(); }, 30);
    },
    close: function () { var r = back(); UI.returnTo = null; set({ ov: r, ce: null, acct: null, rec: r === 'settings' ? null : UI.rec, confirmDel: false }); autoUpdate(); },
    'close-bg': function (v, e) { if (e.target.classList.contains('ov')) { UI.draft = null; A.close(); } },
    sub: function (v) {
      UI.sub = v || null; UI.confirmDel = false; render();
      if (v === 'notify') {
        if (!DEMO) { Cloud.pushState().then(function (s) { UI.pushState = s; render(); }); Cloud.prefs().then(function (p) { UI.prefs = p; render(); }); if (unread()) Cloud.markRead(); }
        setTimeout(function () { H.notices.forEach(function (n) { if (!n.read_at) n.read_at = new Date().toISOString(); }); store(); badge(); }, 400);
      }
    },
    filter: function (v) { set({ filter: v }); }, 'filter-review': function () { set({ tab: 'expenses', filter: 'review' }); },
    period: function (v) { set({ period: v, bar: null }); }, bar: function (v) { set({ bar: UI.bar === +v ? null : +v }); },
    quick: function (v) { set({ ov: 'add', draft: newDraft({ cat: v }) }); },
    add: function () { set({ ov: 'add', draft: newDraft({}) }); },
    edit: function (id) {
      var x = H.entries.find(function (y) { return y.id === id; }); if (!x) return;
      set({ ov: 'add', draft: newDraft({ edit: x.id, type: x.cat === 'xfer' ? 'move' : x.amt > 0 ? 'income' : 'expense', amt: Math.abs(x.amt).toFixed(2), cat: x.cat, acct: x.acct || null, to: x.to || null, name: x.name, date: x.date, who: x.who, note: x.note || '' }) });
    },
    dtype: function (v) {
      readDraft(); var d = UI.draft; d.type = v; d.cat = v === 'income' ? 'inc' : v === 'move' ? 'xfer' : (sortedCats()[0] || {}).id;
      d.acct = defAcct(v === 'income' ? 'deposit' : 'spend'); if (v === 'move') { d.repeat = ''; d.to = (accts().find(function (a) { return a.id !== d.acct; }) || {}).id; } render();
    },
    dacct: function (v) { readDraft(); UI.draft.acct = v || null; render(); },
    dto: function (v) { readDraft(); UI.draft.to = v || null; render(); },
    move: function () { set({ ov: 'add', draft: newDraft({ type: 'move', cat: 'xfer', to: (accts().find(function (a) { return a.id !== defAcct('spend'); }) || {}).id, name: '' }) }); },
    paybill: function (rid) {
      var r = H.recurring.find(function (x) { return x.id === rid; }), b = r && M$.nextDue(r, H.entries, today()); if (!b) return;
      set({ ov: 'add', draft: newDraft({ type: 'expense', amt: (-r.amt).toFixed(2), cat: r.cat, acct: r.acct || defAcct('spend'), name: r.name, bill: { rid: r.id, due: M$.ymd(b.due), id: b.id }, fund: M$.savesUp(r) ? r.id : null }) });
    },
    dcat: function (v) { readDraft(); UI.draft.cat = v; render(); },
    drep: function (v) { readDraft(); UI.draft.repeat = v; render(); },
    saveentry: function () {
      readDraft(); var d = UI.draft, n = num(d.amt);
      if (!n) { toast('Type an amount first'); var f = $('#d-amt'); if (f) f.focus(); return; }
      var mv = d.type === 'move';
      if (mv && (!d.acct || !d.to || d.acct === d.to)) { toast('Pick two different accounts'); return; }
      var amt = (d.type === 'income' ? 1 : -1) * Math.abs(n), c = d.type === 'income' ? 'inc' : mv ? 'xfer' : d.cat;
      var name = (d.name || '').trim() || (mv ? 'Moved to ' + acctName(d.to) : d.type === 'income' ? 'Income' : catName(c)), date = d.date || M$.ymd(today());
      var old = d.edit ? H.entries.find(function (t) { return t.id === d.edit; }) : null;
      put('entries', Object.assign({}, old || { id: d.bill ? d.bill.id : uid('e'), src: 'manual' }, { date: date, name: name, cat: c, amt: amt, who: d.who, note: d.note || '', acct: d.acct || null, to: mv ? d.to : null, fund: old ? old.fund || null : d.fund || null, src: old ? (old.src === 'review' && c ? 'imported' : old.src) : 'manual' }));
      if (!d.edit && d.repeat) put('recurring', { id: uid('r'), name: name, amt: amt, every: d.repeat, day: M$.parse(date).getDate(), start: date, cat: c, active: true, acct: d.acct || null, auto: true, post_from: M$.ymd(M$.addDays(M$.parse(date), 1)), save_up: false, set_aside: 0, fund_saved: 0 });
      UI.draft = null; UI.ov = null; toast(d.bill ? name + ' marked paid' : mv ? 'Moved ' + money(Math.abs(amt), true) : d.edit ? 'Entry updated' : d.repeat ? 'Saved and added to recurring' : 'Saved ' + money(Math.abs(amt), true) + (d.acct ? ' from ' + acctName(d.acct) : ''));
    },
    delentry: function () { drop('entries', UI.draft.edit); UI.draft = null; UI.ov = null; toast('Entry deleted'); },
    cat: function (v) {
      readDraft(); var c = v ? H.categories.find(function (x) { return x.id === v; }) : null;
      UI.returnTo = UI.ov === 'settings' ? 'settings' : UI.ov === 'add' ? 'add' : null;
      if (UI.ov === 'settings' && !UI.sub) UI.sub = 'cats';
      UI.ce = c ? JSON.parse(JSON.stringify(c)) : { id: '', name: '', mode: 'fixed', amount: '', goal: 0, saved: 0, f: [], roll: false, warn: true, sort: H.categories.length };
      if (!UI.ce.f) UI.ce.f = []; set({ ov: 'cat' });
    },
    cmode: function (v) { readCat(); UI.ce.mode = v; if (v === 'save' && !UI.ce.every) UI.ce.every = 'yearly'; render(); },
    newsave: function () { A.cat(''); UI.ce.mode = 'save'; UI.ce.every = 'yearly'; render(); },
    csuggest: function (v) { readCat(); UI.ce.amount = +v; render(); },
    ftok: function (v) { readCat(); var p = v.split('|'); UI.ce.f.push([p[0], p[1]]); render(); },
    fnum: function (v) { readCat(); var n = num(String(val('c-num') || '').replace('%', '')); if (isNaN(n)) { toast('Type a number first'); return; } UI.ce.f.push(['n', n, v]); render(); },
    fundo: function () { readCat(); UI.ce.f.pop(); render(); }, fclear: function () { readCat(); UI.ce.f = []; render(); },
    ctog: function (v) { readCat(); UI.ce[v] = !UI.ce[v]; render(); },
    savecat: function () {
      readCat(); var c = UI.ce;
      if (!c.name.trim()) { toast('Give the category a name'); return; }
      if (c.mode === 'formula' && M$.evalFormula(c.f, M$.context(hh(), null, today())) == null) { toast('Finish the formula first'); return; }
      if (!c.id) c.id = uid('c');
      if (c.mode === 'save') { if (c.saved_now != null) { c.saved = num(c.saved_now) || 0; c.saved_as_of = M$.ymd(today()); } if (!c.every) c.every = 'yearly'; }
      delete c.saved_now;
      put('categories', c);
      if (UI.returnTo === 'add' && UI.draft) UI.draft.cat = c.id;
      var r = back(); UI.returnTo = null; UI.ce = null; UI.ov = r; toast('Saved ' + c.name);
    },
    delcat: function () {
      var id = UI.ce.id;
      H.entries.filter(function (t) { return t.cat === id; }).forEach(function (t) { put('entries', Object.assign({}, t, { cat: null, src: 'review' })); });
      drop('categories', id); var r = back(); UI.returnTo = null; UI.ce = null; UI.ov = r; toast('Category deleted. Its entries need a new one.');
    },
    rec: function (v) {
      var r = v ? H.recurring.find(function (x) { return x.id === v; }) : null;
      UI.returnTo = UI.ov === 'settings' ? 'settings' : null;
      UI.rec = r ? Object.assign({}, r, { kind: r.amt > 0 ? 'income' : 'bill', amt: Math.abs(r.amt), auto: r.auto !== false, fund_saved_now: M$.savesUp(r) ? Math.max(0, M$.fund(r, H.entries, today()).saved) : null }) : { id: '', kind: 'bill', name: '', amt: '', every: 'monthly', day: today().getDate(), start: M$.ymd(today()), cat: (sortedCats()[0] || {}).id, active: true, auto: true, acct: defAcct('spend'), save_up: false, set_aside: '' };
      set({ ov: 'rec' });
    },
    rkind: function (v) { readRec(); UI.rec.kind = v; UI.rec.acct = defAcct(v === 'income' ? 'deposit' : 'spend'); if (v === 'income') { UI.rec.auto = true; UI.rec.save_up = false; } render(); },
    rauto: function (v) { readRec(); UI.rec.auto = v === 'auto'; render(); },
    rsave: function () { readRec(); var r = UI.rec; r.save_up = !r.save_up; var k = M$.CYCLE_MONTHS[r.every] || 1; if (r.save_up && !num(r.set_aside)) r.set_aside = String(Math.ceil((num(r.amt) || 0) / k)); render(); },
    ractive: function () { readRec(); UI.rec.active = UI.rec.active === false; render(); },
    saverec: function () {
      readRec(); var r = UI.rec, n = num(r.amt);
      if (!r.name.trim() || !n) { toast('Add a name and an amount'); return; }
      var old = r.id ? H.recurring.find(function (x) { return x.id === r.id; }) : null, t = today(), bill = r.kind !== 'income';
      var auto = !bill || r.auto !== false, save = bill && !!r.save_up, savedNow = num(r.fund_saved_now);
      var row = {
        id: r.id || uid('r'), name: r.name.trim(), amt: (r.kind === 'income' ? 1 : -1) * Math.abs(n), every: r.every, day: Math.min(31, Math.max(1, parseInt(r.day, 10) || 1)), start: r.start || (M$.CYCLE_MONTHS[r.every] > 1 ? M$.ymd(t) : null),
        cat: r.kind === 'income' ? 'inc' : r.cat, active: r.active !== false, acct: r.acct || null, auto: auto,
        // A new item, or one switched between auto and by hand, starts fresh from tomorrow so nothing old is logged or flagged.
        post_from: old && (old.auto !== false) === auto && old.post_from ? old.post_from : M$.ymd(auto ? M$.addDays(t, 1) : t), last_posted: old && (old.auto !== false) === auto ? old.last_posted || null : null,
        open_before: bill && !auto && r.open_before != null ? r.open_before : null, remind_before: bill && !auto && r.remind_before != null ? r.remind_before : null, fee_after: bill && !auto && r.fee_after != null ? r.fee_after : null,
        save_up: save, set_aside: save ? (num(r.set_aside) || 0) : 0,
        fund_saved: save ? (isNaN(savedNow) ? 0 : savedNow) : 0, fund_as_of: save ? M$.ymd(t) : null
      };
      put('recurring', row);
      var b = back(); UI.returnTo = null; UI.rec = null; UI.ov = b; toast('Saved ' + r.name.trim());
    },
    delrec: function () { drop('recurring', UI.rec.id); var b = back(); UI.returnTo = null; UI.rec = null; UI.ov = b; toast('Removed'); },
    projm: function (v) { set({ proj: v }); },
    acct: function (v) {
      var a = v ? acct(v) : null;
      UI.returnTo = UI.ov === 'settings' ? 'settings' : null; if (UI.ov === 'settings' && !UI.sub) UI.sub = 'accounts';
      UI.acct = a ? Object.assign({}, a) : { id: '', name: '', institution: '', kind: 'checking', opening: 0, spend_default: !accts().length, deposit_default: !accts().length, website: '', phone: '', email: '', notes: '', sort: accts().length };
      set({ ov: 'acct', confirmDel: false });
    },
    akind: function (v) { readAcct(); UI.acct.kind = v; render(); },
    atog: function (v) { readAcct(); UI.acct[v] = !UI.acct[v]; render(); },
    saveacct: function () {
      readAcct(); var a = UI.acct;
      if (!(a.name || '').trim()) { toast('Give the account a name'); return; }
      if (!a.id) a.id = uid('a');
      var bal = num(a.bal), row = { id: a.id, name: a.name.trim(), institution: (a.institution || '').trim(), kind: a.kind, opening: isNaN(bal) ? (+a.opening || 0) : M$.openingFor(hh(), a.id, bal), spend_default: !!a.spend_default, deposit_default: !!a.deposit_default, website: (a.website || '').trim(), phone: (a.phone || '').trim(), email: (a.email || '').trim(), notes: (a.notes || '').trim(), sort: a.sort || 0 };
      ['spend_default', 'deposit_default'].forEach(function (k) { if (row[k]) accts().forEach(function (o) { if (o.id !== row.id && o[k]) put('accounts', Object.assign({}, o, (function () { var x = {}; x[k] = false; return x; })())); }); });
      put('accounts', row);
      var b = back(); UI.returnTo = null; UI.acct = null; UI.ov = b; toast('Saved ' + row.name);
    },
    delacct2: function () {
      if (!UI.confirmDel) { set({ confirmDel: true }); return; }
      var id = UI.acct.id;
      H.entries.filter(function (e) { return e.acct === id || e.to === id; }).forEach(function (e) { put('entries', Object.assign({}, e, { acct: e.acct === id ? null : e.acct, to: e.to === id ? null : e.to })); });
      H.recurring.filter(function (r) { return r.acct === id; }).forEach(function (r) { put('recurring', Object.assign({}, r, { acct: null })); });
      drop('accounts', id); var b = back(); UI.returnTo = null; UI.acct = null; UI.ov = b; UI.confirmDel = false; toast('Account deleted. Its entries stay.');
    },
    plan: function (v) {
      var p = v ? H.plans.find(function (x) { return x.id === v; }) : null;
      var t = today(); UI.plan = p ? Object.assign({}, p) : { id: '', name: '', cost: '', by: M$.ymd(new Date(t.getFullYear(), t.getMonth() + 6, t.getDate())), saved: '' };
      set({ ov: 'plan' });
    },
    plancalc: function () { readPlan(); render(); },
    saveplan: function () {
      readPlan(); var p = UI.plan;
      if (!num(p.cost) || !p.by) { toast('Add what it costs and when'); return; }
      put('plans', { id: p.id || uid('p'), name: (p.name || '').trim() || 'Big purchase', cost: num(p.cost), by: p.by, saved: num(p.saved) || 0 });
      UI.plan = null; UI.ov = null; toast('Plan saved');
    },
    delplan: function () { drop('plans', UI.plan.id); UI.plan = null; UI.ov = null; toast('Plan deleted'); },
    qs: function (v) { UI.q = v; render(); },
    accent: function (v) { LOOK.accent = +v; saveLook(); render(); }, plain: function () { LOOK.plain = !LOOK.plain; saveLook(); render(); },
    pref: function (v) { if (DEMO) { toast('Notification choices come with accounts'); return; } UI.prefs = Object.assign({ bills: true, over: true, reconcile: true, plans: true }, UI.prefs); UI.prefs[v] = !UI.prefs[v]; render(); Cloud.savePrefs(UI.prefs).catch(function () { toast('Could not save. Try again.'); }); },
    push: function () {
      var on = UI.pushState === 'on';
      (on ? Cloud.pushOff() : Cloud.pushOn()).then(function () { return Cloud.pushState(); }).then(function (s) { UI.pushState = s; toast(s === 'on' ? 'Notifications are on' : 'Notifications are off'); }).catch(function (e) { toast(e.message); });
    },
    clearnotes: function () { H.notices = []; store(); render(); if (!DEMO) Cloud.sb.from('notifications').delete().eq('user_id', Cloud.user.id).then(function () {}); },
    signout: function () { if (DEMO) { toast('Sign out works once accounts are set up'); return; } Cloud.signOut().then(function () { H = null; try { localStorage.removeItem(KEY); } catch (e) { /* blocked */ } set({ screen: 'login', ov: null, sub: null }); }); },
    reset: function () { if (!UI.confirmReset) { set({ confirmReset: true }); toast('Tap Start blank again to clear everything on this phone'); return; } UI.confirmReset = false; H = fresh(); store(); demoNotices(); set({ ov: null, sub: null, tab: 'home' }); toast('Cleared. Starting blank.'); },
    sampledata: function () { H = seed(); store(); demoNotices(); set({ ov: null, sub: null, tab: 'home' }); toast('Sample numbers loaded'); },
    authmode: function (v) { UI.auth = { mode: v, msg: '' }; render(); },
    magic: function () { var em = val('au-email'); if (!em) { toast('Type your email first'); return; } Cloud.magic(em).then(function () { UI.auth.msg = 'Check your email for a sign-in link.'; UI.auth.err = false; render(); }, function (e) { UI.auth.msg = e.message; UI.auth.err = true; render(); }); },
    invite: function () { if (DEMO) { UI.invite = 'DEMO1234'; render(); return; } Cloud.invite().then(function (c) { UI.invite = c; render(); }, function (e) { toast(e.message); }); },
    copy: function (v) { (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { toast('Copied'); }, function () { toast('Code: ' + v); }); },
    renamehh: function () { var n = (val('hh-rename') || '').trim(); if (!n) return; H.household.name = n; store(); if (!DEMO) Cloud.saveHousehold({ name: n }); toast('Saved'); },
    savegross: function () { H.household.gross = num(val('gross')) || 0; store(); if (!DEMO) Cloud.saveHousehold({ gross: H.household.gross }); toast('Saved'); },
    saveprofile: function () { var n = (val('pf-name') || '').trim(); if (!n) return; Cloud.sb.auth.updateUser({ data: { name: n } }).then(function () { return Cloud.sb.from('members').update({ name: n }).eq('user_id', Cloud.user.id); }).then(function () { var m = H.members.find(function (x) { return x.user_id === Cloud.user.id; }); if (m) m.name = n; toast('Saved'); }); },
    newpw: function () { var p = val('sec-pw') || ''; if (p.length < 8) { toast('Use at least 8 characters'); return; } Cloud.newPassword(p).then(function () { toast('Password changed'); }, function (e) { toast(e.message); }); },
    export: function (v) { exportData(v); },
    leavehh: function () {
      if (!UI.confirmLeave) { set({ confirmLeave: true }); return; }
      UI.confirmLeave = false;
      Cloud.leave().then(leftHousehold, function (e) { toast(e.message); });
    },
    delhh: function () {
      if ((val('delhh-word') || '').trim().toUpperCase() !== 'DELETE') { toast('Type DELETE to confirm'); return; }
      Cloud.deleteHousehold().then(leftHousehold, function (e) { toast(e.message); });
    },
    syncretry: function () { Cloud.retryFailed().then(function () { var n = Cloud.failed().length; toast(n ? 'Still couldn\u2019t save ' + n + (n > 1 ? ' changes' : ' change') : 'Saved'); if (!n) loadCloud().then(render); }); },
    syncdiscard: function () {
      if (!UI.confirmDiscard) { set({ confirmDiscard: true }); return; }
      Cloud.discardFailed(); UI.confirmDiscard = false; toast('Discarded'); loadCloud().then(render);
    },
    delacct: function () { if (!UI.confirmDel) { set({ confirmDel: true }); return; } Cloud.deleteAccount().then(function () { location.reload(); }, function (e) { toast(e.message); }); },
    delrule: function (v) { drop('rules', v); render(); },
    update: function () { toast('Updating…'); updateNow(); },
    checkupd: function () {
      set({ checking: true });
      fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
        UI.latest = newer(v.version) ? v.version : null; UI.checked = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); set({ checking: false });
        if (!UI.latest) toast('Up to date · version ' + APP_VERSION);
      }).catch(function () { set({ checking: false }); toast('Offline. Try again when you have signal.'); });
    },
    print: function () { try { window.print(); } catch (e) { toast('Use your browser\u2019s Share or Print to save a PDF'); } },
    sample: function () { importRows(M$.parseCSV(sampleCSV()), 'Checking sample.csv'); },
    remember: function (v) { var r = UI.imp.rows[+v]; r.remember = !r.remember; render(); },
    impgo: function () {
      var im = UI.imp, added = 0, left = 0, matched = 0;
      im.rows.forEach(function (r) {
        if (r.status === 'match') { matched++; var m = H.entries.find(function (e) { return e.id === r.entry; }); if (m && m.src === 'manual') put('entries', Object.assign({}, m, { src: 'matched' })); return; }
        added++; if (!r.cat) left++;
        put('entries', { id: uid('i'), date: r.date, name: tidy(r.name), cat: r.cat, amt: r.amt, who: 'Bank', src: r.cat ? 'imported' : 'review', note: '', acct: im.acct || null });
        if (r.remember && r.cat) put('rules', { id: uid('u'), match: keyWords(r.name), cat: r.cat });
      });
      var inMonth = H.entries.filter(function (e) { return e.date.slice(0, 7) === im.month && e.src === 'manual'; }).length;
      put('reconciliations', { month: im.month, status: 'done', file: im.file, matched: matched, added: added, done_by: DEMO ? null : Cloud.user.id, done_at: new Date().toISOString() });
      UI.imp = Object.assign(im, { step: 3, matched: matched, added: added, left: left, unmatched: inMonth }); render();
    },
    impdone: function () { set({ ov: null, tab: 'expenses', filter: 'all' }); }
  };
  function tidy(s) { return String(s).toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).replace(/\s+/g, ' ').trim(); }
  function keyWords(s) { return String(s).replace(/[#\d]+.*$/, '').trim().split(/\s+/).slice(0, 2).join(' ') || s; }
  function importRows(rows, file) {
    if (!rows || !rows.length) { UI.imp = { step: 1, acct: UI.imp && UI.imp.acct, err: 'Could not find Date, Description and Amount columns in that file.' }; render(); return; }
    var counts = {}; rows.forEach(function (r) { var k = r.date.slice(0, 7); counts[k] = (counts[k] || 0) + 1; });
    var month = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    var ac = UI.imp && UI.imp.acct !== undefined ? UI.imp.acct : defAcct('spend');
    UI.imp = { step: 2, file: file, month: month, acct: ac, rows: M$.reconcile(rows, H.entries, H.rules) }; render();
  }
  function sampleCSV() {
    var t = today(), f = function (d) { var x = new Date(t.getFullYear(), t.getMonth(), Math.min(d, t.getDate())); return (x.getMonth() + 1) + '/' + x.getDate() + '/' + x.getFullYear(); };
    return 'Date,Description,Amount\n' + [[1, 'MORTGAGE PMT ONLINE', -1450], [2, 'GROCERY 0442', -118.27], [3, 'STREAMING SVC', -22.99], [4, 'FUEL STOP #12 HINCKLEY', -51.03], [5, 'PAYROLL DEPOSIT', 2140], [6, 'POS PURCHASE 8813', -24.99], [8, 'GROCERY PICKUP 0442', -142.1], [9, 'ACH WATER DEPT', -41.3], [11, 'PIZZA PLACE SANDWICH', -41.25], [12, 'ACH ELECTRIC CO', -128.66], [13, 'CHECK 1043', -200], [15, 'PAYROLL DEPOSIT 2', 780], [15, 'GROCERY 0442', -86.41], [16, 'FUEL STOP #12 HINCKLEY', -48.2]]
      .map(function (r) { return f(r[0]) + ',' + r[1] + ',' + r[2].toFixed(2); }).join('\n');
  }

  // ---------- events ----------
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]'); if (!el || el.tagName === 'SELECT' || el.tagName === 'FORM') return;
    if (el.dataset.a === 'close-bg' && el !== e.target) return;
    var f = A[el.dataset.a]; if (!f) return;
    if (!UI.ov && el.closest('#app')) opener = [el.dataset.a, el.dataset.v || ''];
    e.preventDefault(); f(el.dataset.v, e, el);
  });
  document.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id === 'authf') {
      var m = f.dataset.mode, em = val('au-email'), pw = val('au-pw');
      UI.auth.busy = true; UI.auth.msg = ''; render();
      if (m === 'signup') {
        if (!$('#au-agree') || !$('#au-agree').checked) { UI.auth.busy = false; UI.auth.msg = 'Please agree to the Privacy Policy first'; UI.auth.err = true; render(); return; }
        UI.justAgreed = true;
      } else UI.justAgreed = false;
      var job = m === 'signin' ? Cloud.signIn(em, pw) : m === 'signup' ? Cloud.signUp(em, pw, (val('au-name') || '').trim(), { version: POLICY_VERSION, at: new Date().toISOString() }) : m === 'reset' ? Cloud.reset(em) : Cloud.newPassword(pw);
      job.then(function (r) {
        UI.auth.busy = false;
        if (m === 'signup' && r && !r.session) UI.auth = { mode: 'signin', msg: 'Check your email to confirm your account, then sign in.' };
        else if (m === 'reset') UI.auth = { mode: 'signin', msg: 'Check your email for a reset link.' };
        else if (m === 'newpw') { UI.auth = { mode: 'signin', msg: '' }; start(); return; }
        render();
      }, function (err) { UI.justAgreed = false; UI.auth.busy = false; UI.auth.msg = err.message || 'Something went wrong'; UI.auth.err = true; render(); });
    } else if (f.id === 'consentf') {
      if (!$('#cn-agree') || !$('#cn-agree').checked) return;
      UI.auth.busy = true; render();
      Cloud.agree(POLICY_VERSION, platform(), APP_VERSION).then(function () { UI.auth = { mode: 'signin', msg: '' }; start(); }, function (err) { UI.auth = { msg: err.message, err: true, agree: true }; render(); });
    } else if (f.id === 'hhf') {
      Cloud.createHousehold(val('hh-name')).then(function () { return starterData(); }).then(start, function (err) { UI.auth = { msg: err.message, err: true }; render(); });
    } else if (f.id === 'joinf') {
      Cloud.join(val('hh-code') || '').then(start, function (err) { UI.auth = { msg: err.message, err: true }; render(); });
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'q') { UI.q = e.target.value; var pos = e.target.selectionStart; render(); var q = $('#q'); q.focus(); q.setSelectionRange(pos, pos); }
  });
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'au-agree' || el.id === 'cn-agree') { UI.auth.agree = el.checked; var b = el.form && el.form.querySelector('button[type=submit]'); if (b) b.disabled = !el.checked || !!UI.auth.busy; }
    if (el.id === 'imp-acct') UI.imp.acct = el.value || null;
    if (el.dataset.c === 'impcat') { var r = UI.imp.rows[+el.dataset.i]; r.cat = el.value || null; r.byRule = false; r.status = r.cat ? 'new' : 'review'; render(); }
    if (el.id === 'file' && el.files[0]) {
      var file = el.files[0];
      if (!/\.(csv|txt)$/i.test(file.name)) { UI.imp = { step: 1, acct: UI.imp.acct, err: 'For now, export a CSV file from online banking. Excel and PDF will be added once we see your bank\u2019s format.' }; render(); return; }
      file.text().then(function (t) { importRows(M$.parseCSV(t), file.name); });
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && UI.ov) { UI.draft = null; A.close(); } });

  // ---------- pull down to refresh ----------
  // Pull down from the top of any tab (the page bounces on its own): checks for a new version (and reloads into it), then refreshes the numbers.
  (function () {
    var y0 = null, d = 0, busy = false, T = 70;
    var ptr = function () { var p = $('#ptr'); if (!p) { p = document.createElement('div'); p.id = 'ptr'; p.innerHTML = ic('down') + '<span></span>'; document.body.appendChild(p); } return p; };
    function show(dist, text) { var p = ptr(), h = $('header'); p.style.top = ((h ? h.getBoundingClientRect().bottom : 0) + 6) + 'px'; p.style.opacity = Math.min(1, dist / T); p.style.transform = 'translateX(-50%) translateY(' + Math.min(dist, T + 20) * 0.5 + 'px)'; p.classList.toggle('ready', dist >= T); p.querySelector('span').textContent = text; }
    function hide() { var p = $('#ptr'); if (p) { p.style.opacity = 0; p.classList.remove('spin', 'ready'); } }
    document.addEventListener('touchstart', function (e) { var m = $('main'); y0 = !busy && !UI.ov && UI.screen === 'app' && m && m.contains(e.target) && m.scrollTop <= 0 ? e.touches[0].clientY : null; d = 0; }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (y0 == null) return; d = e.touches[0].clientY - y0; var m = $('main');
      if (d <= 0 || m.scrollTop > 0) { d = 0; hide(); return; }
      show(d, d >= T ? 'Let go to refresh' : 'Pull to refresh');
    }, { passive: true });
    document.addEventListener('touchend', function () { if (y0 == null) return; y0 = null; if (d >= T) refresh(); else hide(); d = 0; });
    function refresh() {
      busy = true; show(T, 'Checking for updates…'); ptr().classList.add('spin');
      fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
        if (newer(v.version)) { show(T, 'Updating to ' + v.version + '…'); return updateNow(); }
        return (DEMO ? Promise.resolve() : loadCloud()).then(function () { runAuto(); if (DEMO) demoNotices(); busy = false; hide(); render(); toast('Up to date · version ' + APP_VERSION); });
      }).catch(function () { busy = false; hide(); toast('Offline. Showing what was saved on this phone.'); });
    }
    A.pullrefresh = refresh;
  })();
  function newer(v) { var a = String(v).split('.').map(Number), b = APP_VERSION.split('.').map(Number); return a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] || (a[1] === b[1] && a[2] > b[2]))); }
  // Drop the cached copy so the reload gets the new version, not the old one.
  function updateNow() {
    var clear = window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : Promise.resolve();
    var sw = navigator.serviceWorker ? navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).catch(function () {}) : Promise.resolve();
    return Promise.all([clear, sw]).then(function () { location.reload(); }, function () { location.reload(); });
  }

  // ---------- start ----------
  // A brand-new household gets a few common categories so the Budget tab isn't empty.
  var STARTER = [['Housing', 1500], ['Groceries', 700], ['Gas & auto', 300], ['Utilities', 300], ['Eating out', 200], ['Fun money', 150]];
  var starterCats = function () { return STARTER.map(function (c, i) { return { id: 'c' + i, name: c[0], mode: 'fixed', amount: c[1], goal: 0, saved: 0, f: [], roll: false, warn: true, sort: i }; }); };
  function starterData() {
    H = blank();
    starterCats().forEach(function (c) { Cloud.put('categories', c); });
    return Cloud.flush();
  }
  // A clean start on this phone: starter categories you can rename, and nothing else.
  function fresh() { var h = blank(); h.household.name = 'Rowland household'; h.members = [{ user_id: 'me', name: 'Solomon', role: 'owner' }]; h.categories = starterCats(); return h; }
  function loadCloud() {
    return Cloud.loadAll().then(function (d) {
      H = { household: d.household, members: d.members, accounts: d.accounts, categories: d.categories, entries: d.entries, recurring: d.recurring, rules: d.rules, plans: d.plans, reconciliations: d.reconciliations, notices: d.notices };
      store();
    });
  }
  function start() {
    if (DEMO) {
      try { H = JSON.parse(localStorage.getItem(KEY)); } catch (e) { H = null; }
      if (!H || !H.categories) { H = fresh(); store(); }
      runAuto(); demoNotices(); UI.screen = 'app'; render(); return;
    }
    if (!Cloud.user) { UI.screen = 'login'; render(); return; }
    var agreedHere = false; try { agreedHere = localStorage.getItem(CONSENT_KEY) === Cloud.user.id + ':' + POLICY_VERSION; } catch (e) { /* blocked */ }
    if (agreedHere) try { var cached = JSON.parse(localStorage.getItem(KEY)); if (cached && cached.categories) { H = cached; UI.screen = 'app'; render(); } } catch (e) { /* no cache */ }
    checkConsent().then(function (ok) {
      if (!ok) { H = null; UI.screen = 'consent'; UI.auth = { msg: '', agree: false }; render(); return; }
      return Cloud.myHousehold().then(afterConsent);
    }).catch(function (e) { if (!H) { UI.screen = 'login'; UI.auth = { mode: 'signin', msg: e.message, err: true }; } toast('Offline. Showing what was saved on this phone.'); render(); });
  }
  // Has this person agreed to the current policy? Someone who just ticked the box at sign-up is recorded here.
  var CONSENT_KEY = 'chching-consent';
  function checkConsent() {
    return Cloud.consent().then(function (c) {
      if (!c) return true; // the database hasn't been updated for agreements yet
      if (!c.ok && UI.justAgreed) return Cloud.agree(POLICY_VERSION, platform(), APP_VERSION).then(function () { UI.justAgreed = false; return checkConsent(); });
      UI.consent = c;
      if (c.ok) try { localStorage.setItem(CONSENT_KEY, Cloud.user.id + ':' + POLICY_VERSION); } catch (e) { /* blocked */ }
      return c.ok;
    });
  }
  function platform() {
    var ua = navigator.userAgent, dev = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Other';
    var home = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
    return dev + (home ? ' Home Screen app' : ' browser');
  }
  function leftHousehold() {
    H = null; try { localStorage.removeItem(KEY); } catch (e) { /* blocked */ }
    UI.ov = null; UI.sub = null; UI.tab = 'home'; start();
  }
  function afterConsent(hid) {
    if (!hid) { UI.screen = 'setup'; UI.auth = { msg: '' }; render(); return; }
    return loadCloud().then(function () {
      UI.screen = 'app'; runAuto(); render(); Cloud.flush();
      var timers = {};
      Cloud.live(function (t) {
        clearTimeout(timers[t]);
        timers[t] = setTimeout(function () {
          if (t === 'notifications') Cloud.notices().then(function (n) { H.notices = n; store(); render(); });
          else if (t === 'members') loadCloud().then(render);
          else if (!Cloud.pending()) Cloud.loadTable(t).then(function (rows) { H[t] = rows; store(); render(); });
        }, 400);
      });
    });
  }
  // A new version installs itself when the app opens or comes back to the front, unless a form is open
  // (then it waits until the form closes, so nothing typed is lost). Once per version, so it can never loop.
  function autoUpdate() {
    if (!UI.latest || UI.ov || UI.screen === 'loading') return;
    var k = 'chching-auto-' + UI.latest; try { if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1'); } catch (e) { /* private mode */ }
    toast('Updating to ' + UI.latest + '…'); updateNow();
  }
  function checkVersion() {
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (v) {
      UI.latest = newer(v.version) ? v.version : null; render(); autoUpdate();
    }).catch(function () { /* offline */ });
  }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { /* not available */ });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { checkVersion(); if (H && UI.screen === 'app') { runAuto(); if (DEMO) demoNotices(); render(); } } });
  Cloud.onFailed = function () { toast('A change didn\u2019t save. See the card at the top.'); };
  var booted = false;
  Cloud.init(function (ev) {
    if (ev === 'PASSWORD_RECOVERY') { UI.screen = 'login'; UI.auth = { mode: 'newpw', msg: '' }; render(); return; }
    if (booted) start();
  }).then(function () { booted = true; start(); checkVersion(); });
  window.ChChing = { version: APP_VERSION, state: function () { return { H: H, UI: UI }; } };
})();
