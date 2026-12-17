// Ch-Ching notifications. Runs every hour from the schedule in supabase/push-schedule.sql.
// For each person whose chosen hour it is (in their own time zone), it adds notices to their inbox
// and pushes the new ones to their phones, with the unread count for the app icon badge.
//   bills      a recurring bill lands tomorrow; for bills you pay yourself, also your reminder day, the day
//              it can first be paid, and the day before late fees; a save-up bill that is short
//   over       a category reaches 80%, or goes over
//   reconcile  last month's statement check isn't done (the 1st, then every 3 days)
//   plan       a "Can we afford it?" plan is short at the current rate (once a month)
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const env = (k: string) => Deno.env.get(k) || '';

function localNow(tz: string) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
    .formatToParts(new Date()).map((p) => [p.type, p.value]));
  return { today: new Date(+parts.year, +parts.month - 1, +parts.day), hour: +parts.hour % 24 };
}

// Notices due for one household on one day. The rules live in js/money.js (Money.notices), shared with the app.
export function noticesFor(h: any, today: Date, prefs: any) {
  return Money.notices(h, today, prefs);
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
        const since = Money.ymd(new Date(today.getFullYear(), today.getMonth() - 13, 1));
        const [hh, categories, recurring, plans, reconciliations, entries] = await Promise.all([
          db.from('households').select('*').eq('id', hid).single().then((r: any) => r.data), q('categories'), q('recurring'), q('plans'), q('reconciliations'),
          db.from('entries').select('*').eq('household_id', hid).gte('date', since).then((r: any) => r.data || [])
        ]);
        const num = (rows: any[]) => rows.map((o) => { for (const k of ['amt', 'amount', 'goal', 'saved', 'cost', 'set_aside', 'fund_saved', 'open_before', 'remind_before', 'fee_after']) if (o[k] != null) o[k] = +o[k]; return o; });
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
