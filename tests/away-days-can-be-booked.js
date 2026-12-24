/**
 * SICK, ON HOLIDAY OR STARTING LATE, FOR DAYS AHEAD.
 *
 * Run:  NODE_PATH="$(pwd)/scraper/node_modules" node tests/away-days-can-be-booked.js
 *
 * Ifrah, 24 Dec: "I want to be able to mark someone as sick or on holiday", "or starting
 * late". 201 is an early room; 201 and 202 are tied to Hodan, who is the one away.
 *
 * SAFETY: never touches the live Supabase project; every request is answered locally.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');
const SUPA_HOST = 'issnrivggzkhrcjfhzit.supabase.co';
const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const WORK_TODAY = (() => { const d = new Date(); if (d.getHours() < 3) d.setDate(d.getDate() - 1); return key(d); })();
const DAY_BEFORE = (() => { const d = new Date(); d.setDate(d.getDate() - (d.getHours() < 3 ? 2 : 1)); return key(d); })();

const SESSION = { access_token: 't', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r', user: { id: 'u1', email: 'a@b.c', aud: 'authenticated', role: 'authenticated' } };
const APP_STATE = {
  staff: [
    { id: 'pSick', name: 'Hodan Sick', crew: 'Team A', isCleaner: true, isLeader: true, floors: [2], hikPersonId: 'h1' },
    { id: 'pWell', name: 'Warsame Well', crew: 'Team B', isCleaner: true, isLeader: true, floors: [3], hikPersonId: 'h2' },
  ],
  // Both rooms are TIED to the person who will call in sick. That is the case that broke:
  // an untied room shares out and stays shared out.
  servicedUnits: [
    { id: 'su201', unit: '201', type: 'office', freq: 'daily', preferEarly: true, lastCleaned: DAY_BEFORE, usualTo: 'pSick', assignedTo: 'pSick' },
    { id: 'su202', unit: '202', type: 'office', freq: 'daily', lastCleaned: DAY_BEFORE, usualTo: 'pSick', assignedTo: 'pSick' },
    // ...and one tied to nobody, which is the case that shares out cleanly.
    { id: 'su203', unit: '203', type: 'office', freq: 'daily', lastCleaned: DAY_BEFORE, assignedTo: 'pSick' },
  ],
  areas: [], completions: {}, assignConfirmed: {}, manualArrivals: {}, floors: 11,
  rollCallTypes: ['office', 'building'],
};
const EVENTS = [
  { person_name: 'Hodan Sick', person_code: '1', event_time: WORK_TODAY + ' 06:30:00' },
  { person_name: 'Warsame Well', person_code: '2', event_time: WORK_TODAY + ' 06:32:00' },
];

function serve() {
  return new Promise((r) => {
    const s = http.createServer((q, res) => {
      const f = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
      const p = path.join(ROOT, f);
      if (!p.startsWith(ROOT) || !fs.existsSync(p)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': f.endsWith('.html') ? 'text/html' : 'text/plain' });
      res.end(fs.readFileSync(p));
    });
    s.listen(0, '127.0.0.1', () => r({ s, port: s.address().port }));
  });
}

const out = [];
const check = (n, c, d) => { out.push([n, !!c]); console.log((c ? '  \x1b[32mPASS\x1b[0m ' : '  \x1b[31mFAIL\x1b[0m ') + n + (c || !d ? '' : '\n       ' + d)); };

(async () => {
  const { s, port } = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(`**://${SUPA_HOST}/**`, async (route) => {
    const req = route.request(), url = req.url(), m = req.method();
    const json = (b, st = 200) => route.fulfill({ status: st, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(b) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }, body: '' });
    if (url.includes('/auth/v1/token')) return json(SESSION);
    if (url.includes('/auth/v1/user')) return json(SESSION.user);
    if (url.includes('/rest/v1/app_state')) {
      if (m === 'GET') {
        const single = String(req.headers()['accept'] || '').includes('pgrst.object');
        return json(single ? { data: APP_STATE } : [{ data: APP_STATE }]);
      }
      return json([{}], 201);
    }
    if (url.includes('/rest/v1/hik_events')) return json(m === 'GET' ? EVENTS : [{}]);
    return json([]);
  });
  await ctx.addInitScript(([h, ss]) => { localStorage.setItem('sb-' + h.split('.')[0] + '-auth-token', JSON.stringify(ss)); }, [SUPA_HOST, SESSION]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.header', { timeout: 20000 });
  await page.waitForTimeout(3000);


  const shot = (n) => process.env.SHOTS ? page.screenshot({ path: path.join(process.env.SHOTS, n + '.png') }) : null;
  const lay = (offset) => page.evaluate((o) => {
    const day = shiftDay(workToday(), o), plan = getPlan(day);
    ['201', '202', '203'].forEach((n) => { plan['unit:su' + n] = { kind: 'unit', refId: 'su' + n, label: 'Unit ' + n, assignedTo: 'pSick', auto: true }; });
    if (!o) mirrorPlanToBoard(day);
    save();
    return day;
  }, offset);
  const who = (day) => page.evaluate((d) => ['201', '202', '203'].map((n) => (getPlan(d)['unit:su' + n] || {}).assignedTo), day);

  console.log('\n\x1b[1mA holiday booked ahead\x1b[0m');
  const d3 = await lay(3), d9 = await lay(9);
  await page.evaluate(() => bookAway('pSick', 'holiday', shiftDay(workToday(), 2), shiftDay(workToday(), 5)));
  const rota = await page.evaluate(() => [0, 1, 2, 5, 6].map((n) => worksOnDay(state.staff.find((p) => p.id === 'pSick'), shiftDay(workToday(), n))));
  check('off from the first day to the last, both included', rota.join() === 'true,true,false,false,true', rota.join());
  check('their rooms on a day already planned go to who is in', (await who(d3)).every((w) => w === 'pWell'), String(await who(d3)));
  check('a day after the holiday is untouched', (await who(d9)).every((w) => w === 'pSick'), String(await who(d9)));
  check('they are still in today', await page.evaluate(() => !isAway('pSick')));
  await page.evaluate((d) => { resyncPlanDay(d); resyncPlanDay(d); }, d3);
  check('re-checking the day does not hand them back', !(await who(d3)).includes('pSick'), String(await who(d3)));

  const kept = await page.evaluate(() => {
    const old = JSON.parse(JSON.stringify(state));                 // another phone, before the booking
    old.staff.forEach((p) => { delete p.awayDays; p.editedAt = '2020-01-01T00:00:00Z'; });
    applyRemote(old);
    return awayBookings('pSick').length;
  });
  check('an older copy from another phone does not lose it', kept === 1, String(kept));

  await page.evaluate(() => { const b = awayBookings('pSick')[0]; cancelAway('pSick', b.from, b.to); });
  check('cancelling gives their own rooms back', (await who(d3)).slice(0, 2).every((w) => w === 'pSick'), String(await who(d3)));
  const back = await page.evaluate(() => {
    const old = JSON.parse(JSON.stringify(state));
    old.staff.find((p) => p.id === 'pSick').awayDays = [{ from: workToday(), to: workToday(), kind: 'sick' }];
    old.staff.forEach((p) => { p.editedAt = '2020-01-01T00:00:00Z'; });
    applyRemote(old);
    return awayBookings('pSick').length;
  });
  check('...and an older copy does not bring a cancelled one back', back === 0, String(back));

  console.log('\n\x1b[1mSick from today, from the phone\x1b[0m');
  const d0 = await lay(0);
  await page.evaluate(() => { hikArrivals = {}; setTab('rollcall'); });
  await page.click('.away-open');
  await page.selectOption('.away-who', 'pSick');
  await page.click('.away-sheet [data-kind="sick"]');
  const last = await page.evaluate(() => shiftDay(workToday(), 2));
  await page.fill('.away-to', last); await page.dispatchEvent('.away-to', 'change');
  await shot('sheet');
  await page.click('.away-save');
  await page.evaluate(() => { state.pendingCover = null; render(); });
  await shot('setup');
  check('away today', await page.evaluate(() => state.attendance.pSick === 'sick'));
  check('today\'s rooms are shared out, plan and board', (await who(d0)).every((w) => w === 'pWell')
    && await page.evaluate(() => state.servicedUnits.every((u) => u.assignedTo !== 'pSick')), String(await who(d0)));
  await page.evaluate(() => { state.attendance.pSick = 'sick'; state.attendanceOn.pSick = shiftDay(workToday(), -1); expireAttendance(); });
  check('the next morning they are still sick', await page.evaluate(() => state.attendance.pSick === 'sick'));
  await page.evaluate(() => setStatus('pSick', 'present'));
  check('putting them back in ends it', await page.evaluate(() => { expireAttendance(); return !isAway('pSick') && !awayBookings('pSick').length; }));

  console.log('\n\x1b[1mStarting late\x1b[0m');
  await lay(3);
  await page.evaluate((d) => bookLateStart('pSick', d, '10:30'), d3);
  let w = await who(d3);
  check('only the early room moves', w[0] === 'pWell' && w[1] === 'pSick' && w[2] === 'pSick', String(w));
  await page.evaluate((d) => resyncPlanDay(d), d3);
  w = await who(d3);
  check('...and stays moved', w[0] === 'pWell' && w[1] === 'pSick', String(w));
  check('they still count as working', await page.evaluate((d) => worksOnDay(state.staff[0], d), d3));
  await page.evaluate(() => { state.assignConfirmed = {}; });
  await lay(0);
  await page.evaluate(() => bookLateStart('pSick', workToday(), '11:00'));
  w = await who(d0);
  check('late today moves the early room now', w[0] === 'pWell' && w[1] === 'pSick', String(w));
  check('and today reads late', await page.evaluate(() => state.attendance.pSick === 'late'));
  await page.evaluate(() => { state.pendingCover = null; setTab('board'); render(); });
  await shot('late');
  check('the Board has the button too', await page.evaluate(() => !!document.querySelector('.away-open')));
  await page.evaluate((d) => { setTab('plan'); planDay = d; render(); }, d3);
  check('Plan a Day says who is late', await page.evaluate(() => /10:30/.test((document.querySelector('.away-strip') || {}).textContent || '')));
  await shot('plan');
  await page.evaluate(() => setTab('team'));
  await shot('team');
  await page.evaluate(() => toggleSick('pSick'));
  check('ringing in sick after all outranks it', await page.evaluate(() => { expireAttendance(); return state.attendance.pSick === 'sick'; }));

  check('no console errors', errs.length === 0, errs.join('\n       '));

  await browser.close(); s.close();
  const passed = out.filter((x) => x[1]).length;
  console.log(`\n${passed} passed, ${out.length - passed} failed`);
  process.exit(out.length - passed ? 1 : 0);
})();
