// Ch-Ching notifications. Runs every hour from the schedule in supabase/push-schedule.sql.
// For each person whose chosen hour it is (in their own time zone), it adds notices to their inbox
// and pushes the new ones to their phones, with the unread count for the app icon badge.
//   bills      a recurring bill lands tomorrow
//   over       a category reaches 80%, or goes over
//   reconcile  last month's statement check isn't done (the 1st, then every 3 days)
//   plan       a "Can we afford it?" plan is short at the current rate (once a month)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const env = (k: string) => Deno.env.get(k) || '';
const MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const money = (n: number) => '$' + Math.round(Math.abs(n)).toLocaleString('en-US');

function localNow(tz: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { today: new Date(+parts.year, +parts.month - 1, +parts.day), hour: +parts.hour % 24 };
}

// Notices due for one household on one day. Pure, so it is easy to test.
export function noticesFor(h: any, today: Date, prefs: any) {
  const out: { kind: string; title: string; body: string; key: string }[] = [];
  const M = Money, mk = M.monthKey(today);
  if (prefs.bills) {
    const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    for (const r of h.recurring) {
      if (r.amt >= 0 || r.active === false) continue;
      if (M.occurrences(r, tomorrow, tomorrow).length) out.push({ kind: 'bill', title: `${r.name} is due tomorrow`, body: `${money(r.amt)} goes out ${tomorrow.toLocaleDateString('en-US', { weekday: 'long' })}.`, key: `bill:${r.id}:${M.ymd(tomorrow)}` });
    }
  }
  if (prefs.over) {
    for (const c of M.monthSummary(h, today).cats) {
      if (c.cat.mode === 'save' || !c.cat.warn || !c.budget) continue;
      if (c.over) out.push({ kind: 'over', title: `${c.cat.name} is over budget`, body: `${money(c.spent)} of ${money(c.budget)} this month.`, key: `over:${c.cat.id}:${mk}` });
      else if (c.spent >= c.budget * 0.8) out.push({ kind: 'over', title: `${c.cat.name} is at ${Math.round(c.spent / c.budget * 100)}%`, body: `${money(c.budget - c.spent)} left for ${MONL[today.getMonth()]}.`, key: `over80:${c.cat.id}:${mk}` });
    }
  }
  if (prefs.reconcile && (today.getDate() - 1) % 3 === 0 && today.getDate() <= 25) {
    const last = new Date(today.getFullYear(), today.getMonth() - 1, 1), lk = M.monthKey(last);
    if (!h.reconciliations.some((r: any) => r.month === lk && r.status === 'done')) out.push({ kind: 'reconcile', title: `${MONL[last.getMonth()]} statement check`, body: 'Import the statement so every entry is matched to the bank.', key: `reconcile:${lk}:${M.ymd(today)}` });
  }
  if (prefs.plans) {
    for (const p of h.plans) {
      const a = M.afford(h, p, today);
      if (!a.ok && a.months > 0) out.push({ kind: 'plan', title: `${p.name} is ${money(a.short)} short`, body: `At this rate. Setting aside ${money(a.perMonth)} a month would cover it.`, key: `plan:${p.id}:${mk}` });
    }
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.headers.get('x-cron-secret') !== env('CRON_SECRET')) return new Response('Not allowed', { status: 401 });
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  webpush.setVapidDetails(env('VAPID_SUBJECT') || 'mailto:chching@roveloper.com', env('VAPID_PUBLIC_KEY'), env('VAPID_PRIVATE_KEY'));
  const force = new URL(req.url).searchParams.get('force') === '1';
  const { data: prefs } = await db.from('notify_prefs').select('*');
  let sent = 0;
  const cache: Record<string, any> = {};
  for (const p of prefs || []) {
    const { today, hour } = localNow(p.tz);
    if (!force && hour !== p.hour) continue;
    const { data: mem } = await db.from('members').select('household_id').eq('user_id', p.user_id);
    for (const m of mem || []) {
      const hid = m.household_id;
      if (!cache[hid]) {
        const q = (t: string) => db.from(t).select('*').eq('household_id', hid).then((r: any) => r.data || []);
        const since = Money.ymd(new Date(today.getFullYear(), today.getMonth() - 4, 1));
        const [hh, categories, recurring, plans, reconciliations, entries] = await Promise.all([
          db.from('households').select('*').eq('id', hid).single().then((r: any) => r.data), q('categories'), q('recurring'), q('plans'), q('reconciliations'),
          db.from('entries').select('*').eq('household_id', hid).gte('date', since).then((r: any) => r.data || [])
        ]);
        const num = (rows: any[]) => rows.map((o) => { for (const k of ['amt', 'amount', 'goal', 'saved', 'cost']) if (o[k] != null) o[k] = +o[k]; return o; });
        cache[hid] = { gross: +(hh?.gross || 0), categories: num(categories).sort((a: any, b: any) => a.sort - b.sort), recurring: num(recurring).filter((r: any) => r.active !== false), plans: num(plans), reconciliations, entries: num(entries) };
      }
      const due = noticesFor(cache[hid], today, p);
      if (!due.length) continue;
      const { data: added } = await db.from('notifications').upsert(due.map((n) => ({ ...n, user_id: p.user_id, household_id: hid })), { onConflict: 'user_id,key', ignoreDuplicates: true }).select();
      if (!added || !added.length) continue;
      const { count } = await db.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', p.user_id).is('read_at', null);
      const { data: subs } = await db.from('push_subscriptions').select('*').eq('user_id', p.user_id);
      for (const n of added) {
        for (const s of subs || []) {
          try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: n.title, body: n.body, tag: n.key, badge: count || added.length }), { TTL: 6 * 3600 });
            sent++;
          } catch (e: any) {
            if (e.statusCode === 404 || e.statusCode === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
          }
        }
      }
    }
  }
  return new Response(JSON.stringify({ ok: true, sent }), { headers: { 'Content-Type': 'application/json' } });
});
