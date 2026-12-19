// Ch-Ching money math. No screen code, so it runs in the browser, in Node tests and on the server.
//
// THE MODEL
//   categories  each has a monthly budget set one of three ways:
//                 fixed    a set amount              { mode:'fixed', amount }
//                 formula  built from tokens         { mode:'formula', f:[['v','take'],['o','×'],['n',12,'%']] }
//                 save     saving up for something that doesn't come every month (Christmas, birthdays):
//                          { mode:'save', goal (what it costs each time), every (once | quarterly | semiannual | yearly),
//                            due (next date, 'YYYY-MM-DD', optional), saved (saved as of saved_as_of), amount (set aside a month) }
//                          The set-aside counts against the budget every month. What's spent in the category comes
//                          out of the saved-up money, not that month's budget, so the big month is no shock.
//   entries     one row per expense (negative amt) or income (positive amt), dated 'YYYY-MM-DD'.
//               cat 'inc' is income; cat null means it still needs a category.
//   recurring   income and bills that repeat: { amt, every, day, start, acct, auto, ... }
//                 every     weekly | biweekly | semimonthly | monthly | quarterly | semiannual | yearly
//                 acct      the account it is paid from or deposited into
//                 auto      logs itself on each date (paychecks, auto-pay) unless false: then you mark it paid.
//                 pay window (bills you pay yourself), in days around each due date:
//                   open_before   earliest you can pay, days before it's due
//                   remind_before your own reminder, days before it's due
//                   fee_after     late fees start this many days after it's due
//                 save up (for bills that don't come every month):
//                   save_up, set_aside (per month), fund_saved (saved as of fund_as_of), fund_as_of
//   accounts    where money sits: { id, name, institution, kind, opening, spend_default, deposit_default, ... }
//               balance = opening + every entry with that acct. A move between accounts is one entry with
//               cat 'xfer', acct = from, to = to-account, amt negative.
//   entries     acct says which account it came from or went to. fund = the recurring id whose saved-up
//               money paid it (so it isn't counted against the monthly budget a second time).
//               Recurring items log entries with the id 'r:<recurring id>:<due date>', so two phones never
//               log the same paycheck twice.
//   plans       "Can we afford it?" goals: { name, cost, by:'YYYY-MM-DD', saved, monthly }
(function (root) {
  'use strict';

  // ---------- dates (local calendar, never UTC) ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function daysIn(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function monthKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function addMonths(d, n) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }
  var round2 = function (n) { return Math.round(n * 100) / 100; };

  // ---------- recurring ----------
  var EVERY = { weekly: 'Weekly', biweekly: 'Every 2 weeks', semimonthly: 'Twice a month', monthly: 'Monthly', quarterly: 'Every 3 months', semiannual: 'Every 6 months', yearly: 'Yearly' };
  var CYCLE_MONTHS = { monthly: 1, quarterly: 3, semiannual: 6, yearly: 12 };
  // Dates a recurring item lands on between from and to (inclusive), as Date objects.
  function occurrences(r, from, to) {
    var out = [], d, start = r.start ? parse(r.start) : null;
    if (r.every === 'weekly' || r.every === 'biweekly') {
      var step = r.every === 'weekly' ? 7 : 14;
      d = start || new Date(from.getFullYear(), from.getMonth(), from.getDate());
      while (d > from) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() - step);
      while (d < from) d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step);
      for (; d <= to; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + step)) out.push(d);
      return out;
    }
    for (var m = new Date(from.getFullYear(), from.getMonth(), 1); m <= to; m = addMonths(m, 1)) {
      var y = m.getFullYear(), mo = m.getMonth(), last = daysIn(y, mo);
      var days = r.every === 'semimonthly' ? [15, last] : [Math.min(r.day || 1, last)];
      var k = CYCLE_MONTHS[r.every] || 1;
      if (k > 1 && start && (((y - start.getFullYear()) * 12 + mo - start.getMonth()) % k + k) % k !== 0) continue;
      days.forEach(function (dd) { var x = new Date(y, mo, dd); if (x >= from && x <= to && (!start || x >= start)) out.push(x); });
    }
    return out.sort(function (a, b) { return a - b; });
  }
  function nextDate(r, today) {
    var o = occurrences(r, today, new Date(today.getFullYear() + 1, today.getMonth(), today.getDate()));
    return o[0] || null;
  }
  function monthlyAmount(r) {
    return { weekly: 52 / 12, biweekly: 26 / 12, semimonthly: 2, monthly: 1, quarterly: 1 / 3, semiannual: 1 / 6, yearly: 1 / 12 }[r.every] * r.amt;
  }
  // Bills that are saved up for count as their monthly set-aside, not on the day they land.
  // Items log themselves unless set to be paid by hand (auto: false).
  var isAuto = function (r) { return r.auto !== false; };
  var savesUp = function (r) { return r.amt < 0 && !!r.save_up; };
  function setAsideTotal(rec) { return round2(rec.filter(savesUp).reduce(function (a, r) { return a + (+r.set_aside || 0); }, 0)); }
  var recId = function (r, due) { return 'r:' + r.id + ':' + (typeof due === 'string' ? due : ymd(due)); };
  var addDays = function (d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); };

  // ---------- accounts ----------
  // Balance of every account, from its opening amount plus the entries that name it.
  function balances(h) {
    var out = {};
    (h.accounts || []).forEach(function (a) { out[a.id] = +a.opening || 0; });
    h.entries.forEach(function (e) {
      if (e.acct && out[e.acct] != null) out[e.acct] += e.amt;
      if (e.cat === 'xfer' && e.to && out[e.to] != null) out[e.to] -= e.amt;
    });
    Object.keys(out).forEach(function (k) { out[k] = round2(out[k]); });
    return out;
  }
  // The opening amount that makes an account show `now` today, given what's already logged to it.
  function openingFor(h, acctId, now) {
    var b = balances(Object.assign({}, h, { accounts: [{ id: acctId, opening: 0 }] }))[acctId] || 0;
    return round2(now - b);
  }

  // ---------- save-up bills ----------
  // Money set aside for one bill: what was saved as of fund_as_of, plus set_aside on the 1st of every
  // month since, less what that bill has been paid from it since.
  function fund(r, entries, today) {
    var asOf = r.fund_as_of ? parse(r.fund_as_of) : today, months = 0;
    for (var m = addMonths(asOf, 1); m <= today; m = addMonths(m, 1)) months++;
    var paid = entries.filter(function (e) { return e.fund === r.id && parse(e.date) >= asOf; }).reduce(function (a, e) { return a - e.amt; }, 0);
    var saved = round2((+r.fund_saved || 0) + months * (+r.set_aside || 0) - paid);
    var next = nextDue(r, entries, today), due = next ? next.due : null;
    var monthsLeft = 0; if (due) for (var x = addMonths(today, 1); x <= due; x = addMonths(x, 1)) monthsLeft++;
    var expect = -r.amt, willHave = round2(saved + monthsLeft * (+r.set_aside || 0));
    return {
      saved: saved, due: due, expect: expect, monthsLeft: monthsLeft, willHave: willHave, short: round2(Math.max(0, expect - willHave)),
      suggest: monthsLeft ? Math.ceil(Math.max(0, expect - saved) / monthsLeft) : round2(Math.max(0, expect - saved)),
      even: Math.ceil(expect / (CYCLE_MONTHS[r.every] || 1))
    };
  }

  // ---------- saving up in a category (Christmas, birthdays) ----------
  var SAVE_EVERY = { once: 0, quarterly: 3, semiannual: 6, yearly: 12 };
  // The next date it happens, rolled forward a cycle at a time once a date has passed. Null when no date is set.
  function catDue(c, today) {
    if (!c.due) return null;
    var d = parse(c.due), k = SAVE_EVERY[c.every || 'yearly'];
    if (k) { var n = 0; while (d < today && n++ < 400) { var x = parse(c.due); d = new Date(x.getFullYear(), x.getMonth() + k * n, Math.min(x.getDate(), daysIn(x.getFullYear(), x.getMonth() + k * n))); } }
    return d;
  }
  // Saved so far = saved as of saved_as_of + the set-aside on the 1st of every month since, less what was spent in it since.
  function catFund(c, entries, today) {
    var asOf = c.saved_as_of ? parse(c.saved_as_of) : today, months = 0, per = +c.amount || 0, goal = +c.goal || 0;
    for (var m = addMonths(asOf, 1); m <= today; m = addMonths(m, 1)) months++;
    var spent = entries.filter(function (e) { return e.cat === c.id && e.amt < 0 && !e.fund && parse(e.date) >= asOf; }).reduce(function (a, e) { return a - e.amt; }, 0);
    var saved = round2((+c.saved || 0) + months * per - spent), due = catDue(c, today), k = SAVE_EVERY[c.every || 'yearly'];
    var monthsLeft = 0; if (due) for (var x = addMonths(today, 1); x <= due; x = addMonths(x, 1)) monthsLeft++;
    var willHave = round2(saved + monthsLeft * per);
    return {
      saved: saved, goal: goal, due: due, monthsLeft: monthsLeft, willHave: willHave, short: due ? round2(Math.max(0, goal - willHave)) : 0,
      suggest: due ? (monthsLeft ? Math.ceil(Math.max(0, goal - saved) / monthsLeft) : 0) : (k ? Math.ceil(goal / k) : 0),
      even: k ? Math.ceil(goal / k) : 0
    };
  }

  // ---------- bills you pay yourself ----------
  // The next unpaid due date of a recurring item (looking back 60 days for one still unpaid), with its pay window.
  function nextDue(r, entries, today) {
    var have = {}; entries.forEach(function (e) { have[e.id] = 1; });
    var from = addDays(today, -60), start = r.start ? parse(r.start) : null;
    if (r.post_from && parse(r.post_from) > from) from = parse(r.post_from);
    if (start && start > from) from = start;
    var list = occurrences(r, from, addDays(today, 400));
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (have[recId(r, d)]) continue;
      if (isAuto(r) && d < today) continue;
      return window_(r, d, today);
    }
    return null;
  }
  function window_(r, due, today) {
    var open = r.open_before != null && r.open_before !== '' ? addDays(due, -r.open_before) : null;
    var remind = r.remind_before != null && r.remind_before !== '' ? addDays(due, -r.remind_before) : null;
    var fee = r.fee_after != null && r.fee_after !== '' ? addDays(due, +r.fee_after) : null;
    var days = Math.round((due - today) / 864e5), status;
    if (fee && today >= fee) status = 'late';
    else if (days < 0) status = 'overdue';
    else if (days === 0) status = 'today';
    else if (open && today >= open) status = 'open';
    else status = 'upcoming';
    return { r: r, due: due, open: open, remind: remind, fee: fee, days: days, status: status, id: recId(r, due) };
  }
  // Bills to pay by hand that need attention: open to pay, due within 10 days, overdue or late.
  function billsToPay(h, today) {
    return h.recurring.filter(function (r) { return r.amt < 0 && r.active !== false && !isAuto(r); }).map(function (r) { return nextDue(r, h.entries, today); })
      .filter(function (b) { return b && (b.status !== 'upcoming' || b.days <= 10 || (b.remind && today >= b.remind)); })
      .sort(function (a, b) { return a.due - b.due; });
  }

  // ---------- recurring items that log themselves ----------
  // Entries to add for paychecks and auto-pay bills whose dates have come, since post_from.
  function autoPost(h, today) {
    var have = {}, out = []; h.entries.forEach(function (e) { have[e.id] = 1; });
    h.recurring.forEach(function (r) {
      if (!isAuto(r) || r.active === false) return;
      var from = r.post_from ? parse(r.post_from) : today;
      if (r.last_posted) { var lp = addDays(parse(r.last_posted), 1); if (lp > from) from = lp; }
      occurrences(r, from, today).forEach(function (d) {
        var id = recId(r, d); if (have[id]) return;
        out.push({ id: id, date: ymd(d), name: r.name, cat: r.amt > 0 ? 'inc' : r.cat, amt: r.amt, who: 'Auto', src: 'recurring', note: '', acct: r.acct || null, fund: savesUp(r) ? r.id : null });
      });
    });
    return out;
  }

  // ---------- formulas ----------
  var VARS = {
    take: 'Take-home pay', gross: 'Gross income', bills: 'Bills total', last: 'Last month', avg3: 'Avg of 3 months'
  };
  var OPS = { '×': '*', '÷': '/', '−': '-', '+': '+', '(': '(', ')': ')' };
  function tokenText(t) {
    if (t[0] === 'v') return VARS[t[1]] || t[1];
    if (t[0] === 'n') return t[2] === '%' ? t[1] + '%' : '$' + Number(t[1]).toLocaleString('en-US');
    return t[1];
  }
  // Evaluates a formula with values from ctx. Only numbers and + - * / ( ) ever reach the evaluator.
  function evalFormula(f, ctx) {
    var s = '';
    for (var i = 0; i < (f || []).length; i++) {
      var t = f[i];
      if (t[0] === 'v') { var v = ctx[t[1]]; if (typeof v !== 'number' || !isFinite(v)) return null; s += '(' + v + ')'; }
      else if (t[0] === 'n') s += '(' + (t[2] === '%' ? t[1] / 100 : +t[1]) + ')';
      else if (OPS[t[1]]) s += OPS[t[1]];
      else return null;
      s += ' ';
    }
    if (!s.trim() || !/^[\d.eE+\-*/() ]*$/.test(s)) return null;
    try { var r = Function('"use strict";return (' + s + ')')(); return isFinite(r) ? round2(r) : null; } catch (e) { return null; }
  }

  // ---------- the household picture for one month ----------
  // Spent per category in a month (positive numbers).
  function spentBy(entries, y, m) {
    var out = {};
    entries.forEach(function (e) {
      var d = parse(e.date);
      if (d.getFullYear() !== y || d.getMonth() !== m || e.amt >= 0 || e.cat === 'xfer' || e.fund) return;
      out[e.cat || '_'] = (out[e.cat || '_'] || 0) - e.amt;
    });
    return out;
  }
  function incomeIn(entries, y, m) {
    return entries.reduce(function (a, e) { var d = parse(e.date); return a + (e.amt > 0 && e.cat !== 'xfer' && d.getFullYear() === y && d.getMonth() === m ? e.amt : 0); }, 0);
  }
  function expectedIncome(rec) { return round2(rec.filter(function (r) { return r.amt > 0; }).reduce(function (a, r) { return a + monthlyAmount(r); }, 0)); }
  function billsTotal(rec) { return round2(-rec.filter(function (r) { return r.amt < 0 && !savesUp(r); }).reduce(function (a, r) { return a + monthlyAmount(r); }, 0)); }

  // Values the formulas can use, for one category in the month containing `on`.
  function context(h, cat, on) {
    var y = on.getFullYear(), m = on.getMonth(), back = function (k) { var d = addMonths(on, -k); return spentBy(h.entries, d.getFullYear(), d.getMonth()); };
    var last = cat ? (back(1)[cat.id] || 0) : 0;
    var avg = cat ? ([1, 2, 3].reduce(function (a, k) { return a + (back(k)[cat.id] || 0); }, 0) / 3) : 0;
    return { take: expectedIncome(h.recurring), gross: h.gross || 0, bills: round2(billsTotal(h.recurring) + setAsideTotal(h.recurring)), last: round2(last), avg3: round2(avg), y: y, m: m };
  }
  function budgetOf(h, cat, on) {
    if (cat.mode === 'formula') { var v = evalFormula(cat.f, context(h, cat, on)); return v == null ? 0 : Math.max(0, v); }
    return +cat.amount || 0;
  }
  function ruleText(cat) {
    if (cat.mode === 'fixed') return 'Fixed $' + (+cat.amount || 0).toLocaleString('en-US') + ' a month';
    if (cat.mode === 'save') return 'Setting aside $' + (+cat.amount || 0).toLocaleString('en-US') + '/mo for $' + (+cat.goal || 0).toLocaleString('en-US') + ' ' + ({ once: 'once', quarterly: 'every 3 months', semiannual: 'every 6 months', yearly: 'a year' }[cat.every || 'yearly']);
    return (cat.f || []).map(tokenText).join(' ');
  }
  function monthSummary(h, on) {
    var y = on.getFullYear(), m = on.getMonth(), spent = spentBy(h.entries, y, m);
    var cats = h.categories.map(function (c) {
      var b = budgetOf(h, c, on), s = round2(spent[c.id] || 0);
      // Saving up: the month uses its set-aside; what's actually spent comes out of the saved-up money.
      if (c.mode === 'save') return { cat: c, budget: b, spent: b, actual: s, left: 0, over: false, pct: 100, save: true };
      return { cat: c, budget: b, spent: s, left: round2(b - s), over: s > b + 0.005, pct: b ? Math.min(100, s / b * 100) : (s ? 100 : 0) };
    });
    var saveIds = {}; h.categories.forEach(function (c) { if (c.mode === 'save') saveIds[c.id] = 1; });
    var planned = round2(cats.reduce(function (a, c) { return a + c.budget; }, 0));
    var totalSpent = round2(Object.keys(spent).reduce(function (a, k) { return a + (saveIds[k] ? 0 : spent[k]); }, 0) + cats.reduce(function (a, c) { return a + (c.save ? c.budget : 0); }, 0));
    return { cats: cats, planned: planned, spent: totalSpent, left: round2(planned - totalSpent), income: round2(incomeIn(h.entries, y, m)), expected: expectedIncome(h.recurring), setAside: setAsideTotal(h.recurring), uncategorized: round2(spent._ || 0) };
  }

  // ---------- projection: what next month (or any month ahead) should look like ----------
  // method 'pace'   variable spending at this month's daily pace
  //        'avg3'   variable spending at the average of the last 3 full months
  // Recurring items are counted exactly, on the dates they land. A category's variable spending is what it
  // spends beyond its recurring bills, and never less than zero.
  function project(h, today, method, monthsAhead) {
    var target = addMonths(today, monthsAhead || 1), y = target.getFullYear(), m = target.getMonth();
    var from = new Date(y, m, 1), to = new Date(y, m, daysIn(y, m));
    var inc = 0, billsByCat = {}, lines = [];
    h.recurring.forEach(function (r) {
      if (savesUp(r)) { lines.push({ name: r.name + ' (set aside)', amt: -round2(+r.set_aside || 0), times: 1 }); return; }
      var n = occurrences(r, from, to).length; if (!n) return;
      if (r.amt > 0) inc += n * r.amt; else billsByCat[r.cat || '_'] = (billsByCat[r.cat || '_'] || 0) - n * r.amt;
      lines.push({ name: r.name, amt: round2(n * r.amt), times: n });
    });
    var dayFrac = today.getDate() / daysIn(today.getFullYear(), today.getMonth());
    var now = spentBy(h.entries, today.getFullYear(), today.getMonth());
    var hist = [1, 2, 3].map(function (k) { var d = addMonths(today, -k); return spentBy(h.entries, d.getFullYear(), d.getMonth()); });
    var recNow = {}; h.recurring.forEach(function (r) { if (r.amt < 0 && !savesUp(r)) recNow[r.cat || '_'] = (recNow[r.cat || '_'] || 0) - occurrences(r, new Date(today.getFullYear(), today.getMonth(), 1), today).length * r.amt; });
    var cats = h.categories.map(function (c) {
      var budget = budgetOf(h, c, target), bills = billsByCat[c.id] || 0, variable;
      if (c.mode === 'save') variable = Math.max(0, +c.amount || 0);
      else if (method === 'avg3') {
        var withData = hist.filter(function (x) { return Object.keys(x).length; });
        var avg = withData.length ? withData.reduce(function (a, x) { return a + (x[c.id] || 0); }, 0) / withData.length : (now[c.id] || 0) / Math.max(dayFrac, 0.1);
        variable = Math.max(0, avg - bills);
      } else variable = Math.max(0, ((now[c.id] || 0) - (recNow[c.id] || 0)) / Math.max(dayFrac, 0.1));
      var total = round2(bills + variable);
      return { cat: c, budget: round2(budget), projected: total, bills: round2(bills), over: total > budget + 0.5 };
    });
    var setAside = setAsideTotal(h.recurring);
    var spend = round2(cats.reduce(function (a, c) { return a + c.projected; }, 0) + (billsByCat._ || 0) + setAside);
    return { month: from, income: round2(inc), spend: spend, setAside: setAside, net: round2(inc - spend), cats: cats, lines: lines, method: method };
  }

  // ---------- "Can we afford it?" ----------
  // Projected savings on the target date = saved now + (projected monthly income − projected monthly spending)
  // × full months left, plus any amount set aside each month for this plan on top. Compared with the cost.
  function afford(h, plan, today) {
    var by = parse(plan.by);
    var months = Math.max(0, (by.getFullYear() - today.getFullYear()) * 12 + by.getMonth() - today.getMonth() + (by.getDate() >= today.getDate() ? 0 : -1));
    // Average the months between now and the date (up to a year), so a month with three paychecks doesn't skew it.
    var n = Math.max(1, Math.min(months, 12)), inc = 0, out = 0;
    for (var k = 1; k <= n; k++) { var pk = project(h, today, 'avg3', k); inc += pk.income; out += pk.spend; }
    var p = { income: round2(inc / n), spend: round2(out / n), net: round2((inc - out) / n) };
    var surplus = Math.max(0, p.net);
    var saved = +plan.saved || 0, cost = +plan.cost || 0;
    var willHave = round2(saved + surplus * months);
    var short = round2(Math.max(0, cost - willHave));
    var perMonth = months ? round2(Math.max(0, cost - saved) / months) : round2(Math.max(0, cost - saved));
    return {
      months: months, surplus: round2(surplus), income: p.income, spend: p.spend, saved: saved, cost: cost, willHave: willHave,
      ok: willHave >= cost, short: short, perMonth: perMonth, extra: round2(willHave - cost),
      formula: 'Saved now + (projected income − projected spending) × months left'
    };
  }

  // ---------- reports ----------
  function report(h, today, period) {
    var y = today.getFullYear(), m = today.getMonth(), d = today.getDate(), bars = [], from, to;
    var sumExp = function (a, b) { return 0 - h.entries.filter(function (e) { var x = parse(e.date); return e.amt < 0 && e.cat !== 'xfer' && x >= a && x <= b; }).reduce(function (s, e) { return s + e.amt; }, 0) || 0; };
    if (period === 'week') {
      from = new Date(y, m, d - 6); to = new Date(y, m, d);
      for (var i = 0; i < 7; i++) { var x = new Date(y, m, d - 6 + i); bars.push([x.toLocaleDateString('en-US', { weekday: 'short' }), sumExp(x, x)]); }
    } else if (period === 'month') {
      from = new Date(y, m, 1); to = new Date(y, m, daysIn(y, m));
      for (var w = 0; w * 7 < daysIn(y, m); w++) bars.push(['Wk ' + (w + 1), sumExp(new Date(y, m, w * 7 + 1), new Date(y, m, Math.min(w * 7 + 7, daysIn(y, m))))]);
    } else if (period === 'quarter') {
      var q0 = m - (m % 3); from = new Date(y, q0, 1); to = new Date(y, q0 + 3, 0);
      for (var k = 0; k < 3; k++) bars.push([new Date(y, q0 + k, 1).toLocaleDateString('en-US', { month: 'short' }), sumExp(new Date(y, q0 + k, 1), new Date(y, q0 + k + 1, 0))]);
    } else {
      from = new Date(y, 0, 1); to = new Date(y, 11, 31);
      for (var mm = 0; mm < 12; mm++) bars.push([new Date(y, mm, 1).toLocaleDateString('en-US', { month: 'narrow' }), sumExp(new Date(y, mm, 1), new Date(y, mm + 1, 0))]);
    }
    var inRange = h.entries.filter(function (e) { var x = parse(e.date); return e.cat !== 'xfer' && x >= from && x <= to; });
    var byCat = {}; inRange.forEach(function (e) { if (e.amt < 0) byCat[e.cat || '_'] = (byCat[e.cat || '_'] || 0) - e.amt; });
    var top = Object.keys(byCat).map(function (k) { var c = h.categories.find(function (c) { return c.id === k; }); return [c ? c.name : 'Needs a category', round2(byCat[k])]; }).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 6);
    var spent = round2(inRange.reduce(function (a, e) { return a + (e.amt < 0 ? -e.amt : 0); }, 0));
    var income = round2(inRange.reduce(function (a, e) { return a + (e.amt > 0 ? e.amt : 0); }, 0));
    return { from: from, to: to, bars: bars, top: top, spent: spent, income: income, kept: round2(income - spent) };
  }

  // ---------- statement import ----------
  function splitCSVLine(l) {
    var out = [], cur = '', q = false;
    for (var i = 0; i < l.length; i++) {
      var ch = l[i];
      if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { out.push(cur.trim()); cur = ''; } else cur += ch;
    }
    out.push(cur.trim()); return out;
  }
  // Reads a bank CSV. Finds the header row and the Date, Description and Amount (or Debit/Credit) columns.
  function parseCSV(text) {
    var lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).filter(function (l) { return l.trim(); }).map(splitCSVLine);
    var hi = lines.findIndex(function (r) { var j = r.join(' ').toLowerCase(); return /date/.test(j) && /(amount|debit|withdraw)/.test(j); });
    if (hi < 0) return null;
    var h = lines[hi].map(function (x) { return x.toLowerCase(); });
    var col = function (re) { return h.findIndex(function (x) { return re.test(x); }); };
    var di = col(/date/), ni = col(/desc|memo|payee|name|details/), ai = col(/^amount$|amount/), dbi = col(/debit|withdraw/), cri = col(/credit|deposit/);
    if (di < 0 || ni < 0 || (ai < 0 && dbi < 0)) return null;
    var num = function (s) { s = String(s || '').replace(/[$,\s]/g, ''); var neg = /^\(.*\)$/.test(s) || /^-/.test(s); var v = parseFloat(s.replace(/[()\-]/g, '')) || 0; return neg ? -v : v; };
    return lines.slice(hi + 1).map(function (l) {
      var amt = ai >= 0 && l[ai] !== '' ? num(l[ai]) : num(l[cri]) - Math.abs(num(l[dbi]));
      var ds = l[di] || '', d = /^\d{4}-\d{2}-\d{2}/.test(ds) ? parse(ds.slice(0, 10)) : new Date(ds);
      return { date: isNaN(d) ? null : ymd(d), name: l[ni] || '', amt: round2(amt) };
    }).filter(function (r) { return r.date && r.amt; });
  }
  // Pairs each statement row with an entry of the same amount within 3 days, or suggests a category.
  function reconcile(rows, entries, rules) {
    var used = {};
    return rows.map(function (r) {
      var m = entries.find(function (e) { return !used[e.id] && Math.abs(e.amt - r.amt) < 0.005 && Math.abs(parse(e.date) - parse(r.date)) <= 3 * 864e5; });
      if (m) { used[m.id] = 1; return Object.assign({}, r, { status: 'match', entry: m.id, label: m.name }); }
      var rule = (rules || []).find(function (x) { return r.name.toLowerCase().indexOf(x.match.toLowerCase()) >= 0; });
      var cat = rule ? rule.cat : (r.amt > 0 ? 'inc' : null);
      return Object.assign({}, r, { status: cat ? 'new' : 'review', cat: cat, byRule: !!rule });
    });
  }

  // ---------- notices (shared by the server and demo mode) ----------
  var MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var dollars = function (n) { return '$' + Math.round(Math.abs(n)).toLocaleString('en-US'); };
  var shortDate = function (d) { return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  function notices(h, today, prefs) {
    var out = [], mk = monthKey(today), tomorrow = addDays(today, 1), same = function (a, b) { return a && b && a - b === 0; };
    if (prefs.bills) {
      h.recurring.forEach(function (r) {
        if (r.amt >= 0 || r.active === false) return;
        if (isAuto(r)) {
          if (occurrences(r, tomorrow, tomorrow).length) out.push({ kind: 'bill', title: r.name + ' is due tomorrow', body: dollars(r.amt) + ' goes out ' + tomorrow.toLocaleDateString('en-US', { weekday: 'long' }) + '.', key: 'bill:' + r.id + ':' + ymd(tomorrow) });
        } else {
          var b = nextDue(r, h.entries, today); if (!b) return;
          var due = ymd(b.due), when = 'Due ' + shortDate(b.due) + (b.fee ? ', late fees after ' + shortDate(addDays(b.fee, -1)) : '') + '.';
          if (same(b.remind, today)) out.push({ kind: 'bill', title: 'Reminder: pay ' + r.name, body: dollars(r.amt) + '. ' + when, key: 'remind:' + r.id + ':' + due });
          if (same(b.open, today)) out.push({ kind: 'bill', title: r.name + ' can be paid now', body: dollars(r.amt) + '. ' + when, key: 'open:' + r.id + ':' + due });
          if (same(b.due, tomorrow)) out.push({ kind: 'bill', title: r.name + ' is due tomorrow', body: dollars(r.amt) + ' and not marked paid yet.', key: 'bill:' + r.id + ':' + due });
          if (same(b.fee, tomorrow)) out.push({ kind: 'bill', title: 'Late fees on ' + r.name + ' start tomorrow', body: 'It was due ' + shortDate(b.due) + ' and isn\u2019t marked paid.', key: 'fee:' + r.id + ':' + due });
        }
        if (savesUp(r)) {
          var f = fund(r, h.entries, today);
          if (f.due && f.monthsLeft === 0 && (f.due - today) / 864e5 <= 7 && f.saved < f.expect) out.push({ kind: 'bill', title: r.name + ': ' + dollars(f.saved) + ' saved', body: 'About ' + dollars(f.expect) + ' is due ' + shortDate(f.due) + '. ' + dollars(f.expect - f.saved) + ' more needed.', key: 'fund:' + r.id + ':' + ymd(f.due) });
        }
      });
    }
    if (prefs.over) {
      monthSummary(h, today).cats.forEach(function (c) {
        if (c.cat.mode === 'save' || !c.cat.warn || !c.budget) return;
        if (c.over) out.push({ kind: 'over', title: c.cat.name + ' is over budget', body: dollars(c.spent) + ' of ' + dollars(c.budget) + ' this month.', key: 'over:' + c.cat.id + ':' + mk });
        else if (c.spent >= c.budget * 0.8) out.push({ kind: 'over', title: c.cat.name + ' is at ' + Math.round(c.spent / c.budget * 100) + '%', body: dollars(c.budget - c.spent) + ' left for ' + MONL[today.getMonth()] + '.', key: 'over80:' + c.cat.id + ':' + mk });
      });
    }
    if (prefs.reconcile && (today.getDate() - 1) % 3 === 0 && today.getDate() <= 25) {
      var last = new Date(today.getFullYear(), today.getMonth() - 1, 1), lk = monthKey(last);
      if (!h.reconciliations.some(function (r) { return r.month === lk && r.status === 'done'; })) out.push({ kind: 'reconcile', title: MONL[last.getMonth()] + ' statement check', body: 'Import the statement so every entry is matched to the bank.', key: 'reconcile:' + lk + ':' + ymd(today) });
    }
    if (prefs.plans) {
      // Saving up for Christmas, birthdays: once a month while behind, and two weeks before the date.
      h.categories.forEach(function (c) {
        if (c.mode !== 'save') return;
        var f = catFund(c, h.entries, today); if (!f.due) return;
        if (f.short && today.getDate() === 1) out.push({ kind: 'plan', title: c.name + ' is ' + dollars(f.short) + ' short', body: 'By ' + shortDate(f.due) + ' at this rate. Setting aside ' + dollars(f.suggest) + ' a month would cover it.', key: 'save:' + c.id + ':' + mk });
        if (Math.round((f.due - today) / 864e5) === 14) out.push({ kind: 'plan', title: c.name + ' is in 2 weeks', body: dollars(f.saved) + ' saved' + (f.saved < f.goal ? ' of ' + dollars(f.goal) + '.' : '. You\u2019re ready.'), key: 'save2w:' + c.id + ':' + ymd(f.due) });
      });
      h.plans.forEach(function (p) {
        var a = afford(h, p, today);
        if (!a.ok && a.months > 0) out.push({ kind: 'plan', title: p.name + ' is ' + dollars(a.short) + ' short', body: 'At this rate. Setting aside ' + dollars(a.perMonth) + ' a month would cover it.', key: 'plan:' + p.id + ':' + mk });
      });
    }
    return out;
  }

  var api = {
    pad: pad, ymd: ymd, parse: parse, daysIn: daysIn, monthKey: monthKey, addMonths: addMonths, round2: round2,
    EVERY: EVERY, CYCLE_MONTHS: CYCLE_MONTHS, occurrences: occurrences, addDays: addDays, recId: recId, savesUp: savesUp, isAuto: isAuto, setAsideTotal: setAsideTotal,
    balances: balances, openingFor: openingFor, fund: fund, catFund: catFund, catDue: catDue, SAVE_EVERY: SAVE_EVERY, nextDue: nextDue, billsToPay: billsToPay, autoPost: autoPost, notices: notices, nextDate: nextDate, monthlyAmount: monthlyAmount,
    VARS: VARS, tokenText: tokenText, evalFormula: evalFormula, context: context, budgetOf: budgetOf, ruleText: ruleText,
    expectedIncome: expectedIncome, billsTotal: billsTotal, monthSummary: monthSummary, spentBy: spentBy,
    project: project, afford: afford, report: report, parseCSV: parseCSV, reconcile: reconcile
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Money = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
