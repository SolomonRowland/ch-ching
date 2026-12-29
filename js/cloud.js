// Ch-Ching accounts, syncing and push. Talks to Supabase; everything else in the app goes through here.
// With no project in js/config.js the app runs in demo mode on one device and this file stays idle.
(function () {
  'use strict';
  var cfg = window.CHCHING_CLOUD || {};
  var TABLES = ['accounts', 'categories', 'entries', 'recurring', 'rules', 'plans', 'reconciliations'];
  var OUTBOX = 'chching-outbox', FAILED = 'chching-failed';
  var C = { on: !!(cfg.url && cfg.key && window.supabase), sb: null, user: null, hid: null, chan: null };

  function outbox() { try { return JSON.parse(localStorage.getItem(OUTBOX)) || []; } catch (e) { return []; } }
  function saveOutbox(o) { try { localStorage.setItem(OUTBOX, JSON.stringify(o)); } catch (e) { /* storage full or blocked */ } }
  // Changes the server turned down. They are kept here, never thrown away, until the person retries or discards them.
  function failed() { try { return JSON.parse(localStorage.getItem(FAILED)) || []; } catch (e) { return []; } }
  function saveFailed(f) { try { localStorage.setItem(FAILED, JSON.stringify(f)); } catch (e) { /* storage full or blocked */ } }

  C.init = function (onAuth) {
    if (!C.on) return Promise.resolve(null);
    C.sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
    C.sb.auth.onAuthStateChange(function (ev, s) {
      var was = C.user && C.user.id; C.user = s ? s.user : null;
      if ((C.user && C.user.id) !== was || ev === 'PASSWORD_RECOVERY') onAuth(ev);
    });
    window.addEventListener('online', C.flush);
    return C.sb.auth.getSession().then(function (r) { C.user = r.data.session ? r.data.session.user : null; return C.user; });
  };
  var appUrl = function () { return location.origin + location.pathname; };
  var ok = function (r) { if (r.error) throw r.error; return r.data; };

  C.signIn = function (email, pw) { return C.sb.auth.signInWithPassword({ email: email, password: pw }).then(ok); };
  // agreed: { version, at } from the sign-up checkbox, kept on the account as well as in the consents table.
  C.signUp = function (email, pw, name, agreed) { return C.sb.auth.signUp({ email: email, password: pw, options: { data: { name: name, policy_version: agreed.version, policy_agreed_at: agreed.at }, emailRedirectTo: appUrl() } }).then(ok); };
  C.magic = function (email) { return C.sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: appUrl(), shouldCreateUser: false } }).then(ok); };
  C.reset = function (email) { return C.sb.auth.resetPasswordForEmail(email, { redirectTo: appUrl() }).then(ok); };
  C.newPassword = function (pw) { return C.sb.auth.updateUser({ password: pw }).then(ok); };
  C.signOut = function () { if (C.chan) C.sb.removeChannel(C.chan); C.chan = null; C.hid = null; return C.sb.auth.signOut(); };
  C.deleteAccount = function () { return C.sb.rpc('delete_account').then(ok).then(C.signOut); };
  // ---------- privacy policy agreement ----------
  // Resolves { current, agreed: { version, at } | null, ok }. Resolves null when the database predates agreements.
  C.consent = function () {
    return C.sb.rpc('my_consent').then(function (r) {
      if (r.error) { if (/my_consent|PGRST202|schema cache/i.test((r.error.code || '') + ' ' + (r.error.message || ''))) return null; throw r.error; }
      return r.data;
    });
  };
  C.agree = function (version, platform, appVersion) { return C.sb.rpc('record_consent', { version: version, platform: platform, app_version: appVersion }).then(ok); };
  C.myName = function () { return (C.user && C.user.user_metadata && C.user.user_metadata.name) || (C.user ? C.user.email.split('@')[0] : ''); };

  // ---------- households ----------
  C.myHousehold = function () {
    return C.sb.from('members').select('household_id').eq('user_id', C.user.id).order('joined_at').limit(1).then(ok)
      .then(function (rows) { C.hid = rows[0] ? rows[0].household_id : null; return C.hid; });
  };
  C.createHousehold = function (name) { return C.sb.rpc('create_household', { hname: name, pname: C.myName() }).then(ok).then(function (id) { C.hid = id; return id; }); };
  C.join = function (code) { return C.sb.rpc('join_household', { c: code, pname: C.myName() }).then(ok).then(function (id) { C.hid = id; return id; }); };
  C.invite = function () { return C.sb.rpc('create_invite', { hid: C.hid }).then(ok); };
  C.leave = function () { return C.sb.rpc('leave_household', { hid: C.hid }).then(ok).then(function () { C.hid = null; }); };
  C.deleteHousehold = function () { return C.sb.rpc('delete_household', { hid: C.hid }).then(ok).then(function () { C.hid = null; }); };
  C.saveHousehold = function (patch) { return C.sb.from('households').update(patch).eq('id', C.hid).then(ok); };

  // Everything for the household, in one go. The data is small (two people), so it is loaded whole.
  C.loadAll = function () {
    var q = function (t) { return C.sb.from(t).select('*').eq('household_id', C.hid).then(ok); };
    return Promise.all([
      C.sb.from('households').select('*').eq('id', C.hid).single().then(ok),
      C.sb.from('members').select('*').eq('household_id', C.hid).then(ok)
    ].concat(TABLES.map(q)).concat([C.notices()])).then(function (r) {
      var out = { household: r[0], members: r[1], notices: r[r.length - 1] };
      TABLES.forEach(function (t, i) { out[t] = r[i + 2].map(clean); });
      return out;
    });
  };
  C.loadTable = function (t) { return C.sb.from(t).select('*').eq('household_id', C.hid).then(ok).then(function (rows) { return rows.map(clean); }); };
  function clean(row) { var o = Object.assign({}, row); delete o.household_id; delete o.updated_at; ['amt', 'amount', 'goal', 'saved', 'cost', 'opening', 'set_aside', 'fund_saved'].forEach(function (k) { if (o[k] != null) o[k] = +o[k]; }); return o; }

  // ---------- writes, with an outbox so nothing is lost offline ----------
  C.put = function (table, row) { push({ op: 'put', table: table, row: Object.assign({}, row, { household_id: C.hid }) }); };
  C.del = function (table, key) { push({ op: 'del', table: table, key: Object.assign({ household_id: C.hid }, key) }); };
  function push(job) { if (!C.on || !C.hid) return; var o = outbox(); o.push(job); saveOutbox(o); C.flush(); }
  var flushing = false;
  C.flush = function () {
    if (flushing || !C.sb || !C.user || !navigator.onLine) return Promise.resolve();
    var o = outbox(); if (!o.length) return Promise.resolve();
    flushing = true;
    var job = o[0], b = C.sb.from(job.table);
    var w = job.op === 'put' ? b.upsert(Object.assign({}, job.row, job.table === 'reconciliations' || job.table === 'plans' ? {} : { updated_at: new Date().toISOString() })) : b.delete().match(job.key);
    return w.then(function (r) {
      flushing = false;
      if (r.error && /network|fetch/i.test(r.error.message || '')) return; // try again when back online
      saveOutbox(outbox().slice(1));
      if (r.error) {
        var f = failed(); f.push(Object.assign({}, job, { error: r.error.message || 'Rejected by the server', at: new Date().toISOString() })); saveFailed(f);
        if (C.onFailed) C.onFailed(f.length);
      }
      return C.flush();
    }, function () { flushing = false; });
  };
  C.pending = function () { return outbox().length; };
  C.failed = failed;
  // Puts every turned-down change back in line and tries again. Anything still refused comes back to the list.
  C.retryFailed = function () { var f = failed(); saveFailed([]); saveOutbox(outbox().concat(f.map(function (j) { return { op: j.op, table: j.table, row: j.row, key: j.key }; }))); return C.flush(); };
  C.discardFailed = function () { saveFailed([]); };

  // ---------- live updates from the other phone ----------
  C.live = function (onTable) {
    if (C.chan) C.sb.removeChannel(C.chan);
    var ch = C.sb.channel('hh-' + C.hid);
    TABLES.concat(['members']).forEach(function (t) {
      ch.on('postgres_changes', { event: '*', schema: 'public', table: t, filter: 'household_id=eq.' + C.hid }, function () { onTable(t); });
    });
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + C.user.id }, function () { onTable('notifications'); });
    C.chan = ch.subscribe();
  };

  // ---------- notifications ----------
  C.notices = function () { return C.sb.from('notifications').select('*').eq('user_id', C.user.id).order('created_at', { ascending: false }).limit(50).then(ok); };
  C.markRead = function () { return C.sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', C.user.id).is('read_at', null).then(ok); };
  C.prefs = function () { return C.sb.from('notify_prefs').select('*').eq('user_id', C.user.id).maybeSingle().then(ok); };
  C.savePrefs = function (p) { return C.sb.from('notify_prefs').upsert(Object.assign({}, p, { user_id: C.user.id })).then(ok); };
  function keyBytes(b64) {
    var pad = '='.repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, function (c) { return c.charCodeAt(0); });
  }
  C.canPush = function () { return 'serviceWorker' in navigator && 'PushManager' in window && !!cfg.push; };
  C.pushOn = function () {
    if (!C.canPush()) return Promise.reject(new Error('This phone can only get notifications when Ch-Ching is opened from its Home Screen icon.'));
    return Notification.requestPermission().then(function (p) {
      if (p !== 'granted') throw new Error('Notifications are blocked. Allow them for Ch-Ching in your phone\u2019s Settings.');
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      return reg.pushManager.getSubscription().then(function (s) { return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(cfg.push) }); });
    }).then(function (sub) {
      var j = sub.toJSON();
      return C.sb.from('push_subscriptions').upsert({ endpoint: j.endpoint, user_id: C.user.id, p256dh: j.keys.p256dh, auth: j.keys.auth }).then(ok);
    }).then(function () { return C.prefs(); }).then(function (p) { return p || C.savePrefs({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Chicago' }); });
  };
  C.pushOff = function () {
    return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) {
      if (!s) return; var ep = s.endpoint;
      return s.unsubscribe().then(function () { return C.sb.from('push_subscriptions').delete().eq('endpoint', ep); });
    });
  };
  C.pushState = function () {
    if (!C.canPush()) return Promise.resolve('unsupported');
    return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (s) { return s && Notification.permission === 'granted' ? 'on' : 'off'; });
  };

  window.Cloud = C;
})();
