// Signed-in flows against a pretend Supabase: the sign-up agreement, the re-agreement screen, and changes the server
// turns down. Start the server first (npm start), then: npm run test:cloud
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8766/';
const SB = 'https://fake-project.supabase.test';

(async () => {
  const b = await chromium.launch(), errs = [];
  const run = async (name, opts, steps) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    const db = Object.assign({ consent: null, members: [], rejectEntries: false, consentsRecorded: [], entries: [] }, opts);
    const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'solomon@example.com', user_metadata: { name: 'Solomon' }, app_metadata: {}, created_at: new Date().toISOString() };
    const session = { access_token: 'x.' + Buffer.from(JSON.stringify({ sub: 'u1', exp: 4102444800 })).toString('base64url') + '.y', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user };
    await p.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `window.CHCHING_CLOUD = { url: '${SB}', key: 'test-key', push: '' };` }));
    await p.route(SB + '/**', async (r) => {
      const u = new URL(r.request().url()), path = u.pathname, method = r.request().method();
      const json = (body, status = 200) => r.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
      if (method === 'OPTIONS') return json({});
      if (path === '/auth/v1/signup') { db.signupBody = r.request().postDataJSON(); return json(session); }
      if (path === '/auth/v1/token') return json(session);
      if (path === '/auth/v1/user') return json(user);
      if (path === '/rest/v1/rpc/my_consent') return json(db.consent ? { current: '1.0', agreed: db.consent, ok: db.consent.version === '1.0' } : { current: '1.0', agreed: null, ok: false });
      if (path === '/rest/v1/rpc/record_consent') { const a = r.request().postDataJSON(); db.consentsRecorded.push(a); db.consent = { version: a.version, at: new Date().toISOString() }; return json(db.consent.at); }
      if (path === '/rest/v1/members') return json(u.searchParams.get('select') === 'household_id' ? db.members.map((m) => ({ household_id: m.household_id })) : db.members);
      if (path === '/rest/v1/households') return json({ id: 'h1', name: 'Test household', gross: 0 });
      if (path === '/rest/v1/notifications') return json([]);
      if (path === '/rest/v1/entries' && method === 'POST') {
        if (db.rejectEntries) return json({ code: '42703', message: 'column "mystery" of relation "entries" does not exist' }, 400);
        db.entries.push(r.request().postDataJSON()); return json([], 201);
      }
      if (path.startsWith('/rest/v1/')) return json(method === 'GET' ? [] : [], method === 'GET' ? 200 : 201);
      return r.fulfill({ status: 404, body: '' });
    });
    await p.goto(BASE);
    if (opts.signedIn) { await p.evaluate(([k, s]) => { localStorage.clear(); localStorage.setItem(k, JSON.stringify(s)); }, ['sb-fake-project-auth-token', session]); await p.reload(); }
    else { await p.evaluate(() => localStorage.clear()); await p.reload(); }
    await steps(p, db);
    await ctx.close();
  };
  const has = async (p, text) => { await p.waitForFunction((t) => document.body.innerText.includes(t), text, { timeout: 5000 }).catch(() => { throw new Error('Expected to see: ' + text); }); };

  // 1. Sign-up: the button stays off until the box is ticked; the agreement is stored on the account and on the server.
  await run('signup', {}, async (p, db) => {
    await has(p, 'Sign in'); await p.click('[data-a=authmode][data-v=signup]');
    await p.fill('#au-name', 'Solomon'); await p.fill('#au-email', 'solomon@example.com'); await p.fill('#au-pw', 'correct horse');
    if (await p.isChecked('#au-agree')) throw new Error('Agreement box starts ticked');
    if (!(await p.isDisabled('#authf button[type=submit]'))) throw new Error('Create account works without agreeing');
    await p.check('#au-agree');
    if (await p.isDisabled('#authf button[type=submit]')) throw new Error('Create account stays off after agreeing');
    await p.click('#authf button[type=submit]');
    await has(p, 'Start your household budget');
    if (!db.signupBody || db.signupBody.data.policy_version !== '1.0' || !db.signupBody.data.policy_agreed_at) throw new Error('Agreement not stored on the account');
    if (db.consentsRecorded.length !== 1 || db.consentsRecorded[0].version !== '1.0' || !/browser|app/.test(db.consentsRecorded[0].platform) || !db.consentsRecorded[0].app_version) throw new Error('Agreement not recorded on the server: ' + JSON.stringify(db.consentsRecorded));
    await p.screenshot({ path: __dirname + '/shots/cloud-1-after-signup.png' });
  });

  // 2. An account with no agreement (or an older one) sees the agreement screen and nothing else until it agrees.
  await run('reagree', { signedIn: true, consent: { version: '0.9', at: '2026-01-01T00:00:00Z' } }, async (p, db) => {
    await has(p, 'Please read version 1.0');
    if (await p.$('nav')) throw new Error('Budget shown before agreeing');
    if (!(await p.isDisabled('#consentf button[type=submit]'))) throw new Error('Agree works without ticking');
    await p.screenshot({ path: __dirname + '/shots/cloud-2-reagree.png' });
    await p.check('#cn-agree'); await p.click('#consentf button[type=submit]');
    await has(p, 'Start your household budget');
    if (db.consentsRecorded.length !== 1) throw new Error('Re-agreement not recorded');
  });

  // 3. A change the server turns down is kept, shown, and can be tried again.
  await run('rejected', { signedIn: true, consent: { version: '1.0', at: '2026-12-29T00:00:00Z' }, members: [{ household_id: 'h1', user_id: 'u1', name: 'Solomon', role: 'owner' }], rejectEntries: true }, async (p, db) => {
    await p.waitForSelector('nav');
    await p.click('[data-a=add]'); await p.fill('#d-amt', '12'); await p.fill('#d-name', 'Coffee'); await p.click('[data-a=saveentry]');
    await has(p, '1 change didn\u2019t save'); await has(p, 'does not exist');
    if ((await p.evaluate(() => JSON.parse(localStorage.getItem('chching-failed')).length)) !== 1) throw new Error('Rejected change not kept');
    await p.screenshot({ path: __dirname + '/shots/cloud-3-rejected.png' });
    db.rejectEntries = false; await p.click('[data-a=syncretry]');
    await p.waitForFunction(() => !document.body.innerText.includes('didn\u2019t save'), null, { timeout: 5000 });
    if (!db.entries.some((e) => e.name === 'Coffee')) throw new Error('Retry did not send the change');
    // Privacy page shows when this person agreed.
    await p.click('[data-a=ov][data-v=settings]'); await p.click('[data-a=sub][data-v=privacy]'); await has(p, 'You agreed to version 1.0');
    await p.click('[data-a=sub][data-v=""]'); await p.click('[data-a=sub][data-v=household]'); await has(p, 'Type DELETE to confirm'); await has(p, 'leaving deletes the household');
    await p.screenshot({ path: __dirname + '/shots/cloud-4-household.png' });
  });

  await b.close();
  if (errs.length) { console.error('Page errors:\n' + errs.join('\n')); process.exit(1); }
  console.log('Signed-in checks passed: agreement at sign-up, re-agreement, rejected changes kept and retried');
})().catch((e) => { console.error(e); process.exit(1); });
