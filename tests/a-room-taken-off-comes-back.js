/**
 * A ROOM TAKEN OFF CAN BE PUT BACK — EVERY WAY, AND FROM THE BOARD.
 *
 * Ifrah, 2026-12-16: "when I delete a room from the schedule why can't I add it again".
 * Only the ↺ under Skipped today cleared both marks a take-off leaves. ＋ under Not due
 * today and Plan a Day each left one behind, and the room never came back.
 *
 * Run:  NODE_PATH="$(pwd)/scraper/node_modules" node tests/a-room-taken-off-comes-back.js
 */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..');
const SUPA_HOST = 'issnrivggzkhrcjfhzit.supabase.co';
const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
// THE WORK DAY, NOT THE CALENDAR DAY — the app's day turns over at 3am.
const WORK_TODAY = (() => { const d = new Date(); if (d.getHours() < 3) d.setDate(d.getDate() - 1); return key(d); })();
// NOT A FRIDAY, EVER. "Cleaned the day before" is how nearly every fixture here makes a
// room due today — and the daily rooms are cleaned on the Friday in advance of the
// Saturday, so on a Saturday that clean covers today and the room is deliberately NOT
// due. A fixture pinned to literal yesterday therefore passes six days a week and fails
// on the seventh, taking the board, the hand-out and the levelling tests down with it
// for reasons that have nothing to do with what they are testing. Step back past a
// Friday so "recently cleaned, due today" means that whatever day the suite is run.
const DAY_BEFORE = (() => { const d = new Date(); d.setDate(d.getDate() - (d.getHours() < 3 ? 2 : 1)); while (d.getDay() === 5) d.setDate(d.getDate() - 1); return key(d); })();

// A Friday comfortably in the future, so every date the schedule is questioned about
// is on the same side of "today" whatever day this test is run on. The carry-forward
// for outstanding work only applies up to today, and mixing the two sides of that
// line is how a schedule test comes out differently on a Tuesday.
const FRI = (() => { const d = new Date(WORK_TODAY + 'T12:00:00'); d.setDate(d.getDate() + 8); while (d.getDay() !== 5) d.setDate(d.getDate() + 1); return key(d); })();
const shift = (day, n) => { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return key(d); };
const THU = shift(FRI, -1), SAT = shift(FRI, 1), SUN = shift(FRI, 2), MON = shift(FRI, 3);

const SESSION = { access_token: 't', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1e3) + 3600, refresh_token: 'r', user: { id: 'u1', email: 'a@b.c', aud: 'authenticated', role: 'authenticated' } };

const APP_STATE = {
  staff: [{ id: 'p1', name: 'Amina Yusuf', crew: 'Team A', isCleaner: true, isLeader: true, floors: [] }],
  teams: [{ name: 'Team A', color: '#0284c7', floors: [] }],
  servicedUnits: [],
  floors: 11, completions: {}, assignConfirmed: {}, manualArrivals: {}, attendance: {}, plans: {},
};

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
const results = [];
const check = (n, ok, d) => { results.push([n, !!ok]); console.log((ok ? '  \x1b[32mPASS\x1b[0m ' : '  \x1b[31mFAIL\x1b[0m ') + n + (ok || !d ? '' : '\n         ' + d)); };

(async () => {
  const { s: s0, port } = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  await ctx.route(`**://${SUPA_HOST}/**`, async (route) => {
    const req = route.request(), url = req.url(), m = req.method();
    const json = (b, st = 200) => route.fulfill({ status: st, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(b) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }, body: '' });
    if (url.includes('/auth/v1/token')) return json(SESSION);
    if (url.includes('/auth/v1/user')) return json(SESSION.user);
    if (url.includes('/rest/v1/app_state')) {
      if (m === 'GET') { const single = String(req.headers()['accept'] || '').includes('pgrst.object'); return json(single ? { data: APP_STATE } : [{ data: APP_STATE }]); }
      return json([{}], 201);                 // swallowed — this test never writes anything back
    }
    if (url.includes('/rest/v1/hik_events')) return json([]);
    if (url.includes('/rest/v1/cleaning_log')) return json([], m === 'POST' ? 201 : 200);
    return json([]);
  });
  await ctx.addInitScript(([h, ss]) => { localStorage.setItem('sb-' + h.split('.')[0] + '-auth-token', JSON.stringify(ss)); }, [SUPA_HOST, SESSION]);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.header', { timeout: 20000 });
  await page.waitForTimeout(3000);


  const setup = () => page.evaluate(() => {
    const t = workToday(), y = shiftDay(t, -1);
    state.servicedUnits = []; state.plans = {}; state.planDropped = {}; state.completions = {};
    state.attendance = { p1: 'present' };
    ['704', '705'].forEach((n) => {
      const u = { id: 'u' + n, unit: n, type: 'office', freq: 'daily', daysAuto: false, days: [0, 1, 2, 3, 4, 5, 6], lastCleaned: y, assignedTo: 'p1' };
      state.servicedUnits.push(u);
      getPlan(t)['unit:' + u.id] = { kind: 'unit', refId: u.id, label: 'Unit ' + n, assignedTo: 'p1' };
    });
    _boardDay = 0; state.tab = 'board'; render();
  });
  const onBoard = (n) => page.locator('.bd-job', { hasText: n }).count().then((c) => c > 0);
  const status = () => page.evaluate(() => {
    const u = state.servicedUnits.find((x) => x.id === 'u704'), t = workToday();
    return { skipped: skippedToday(u), due: dueOnDay(u, t), inPlan: !!getPlan(t)['unit:u704'],
      dropped: !!((state.planDropped || {})[t] || {})['unit:u704'] };
  });
  const back = (s) => !s.skipped && s.due && s.inPlan && !s.dropped;
  const takeOff = () => page.evaluate(() => toggleSkipToday('u704'));

  // 1. The ↺ under the board.
  await setup(); await takeOff(); await page.waitForTimeout(150);
  check('taken off: gone from the board', !(await onBoard('704')));
  check('taken off: listed under the board', await page.locator('.bd-putback', { hasText: '704' }).count() === 1);
  await page.locator('.bd-putback', { hasText: '704' }).click(); await page.waitForTimeout(150);
  let s = await status();
  check('↺ under the board puts it back', back(s) && (await onBoard('704')), JSON.stringify(s));
  check('and the ↺ row goes away', await page.locator('.bd-putback').count() === 0);

  // 2. ＋ under Not due today (toggleRoomOnToday) — the bug.
  await setup(); await takeOff();
  const inNotDue = await page.evaluate(() => { state.tab = 'rollcall'; render(); return document.body.textContent.includes('＋ 704'); });
  check('a skipped room is not offered again under Not due today', !inNotDue);
  await page.evaluate(() => toggleRoomOnToday('u704'));
  s = await status();
  check('＋ to today clears the skip too', back(s), JSON.stringify(s));

  // 3. Plan a Day → Add jobs (togglePlanJob) — the other half of the bug.
  await setup(); await takeOff();
  await page.evaluate(() => togglePlanJob(workToday(), 'unit', 'u704', 'Unit 704'));
  s = await status();
  check('adding it on Plan a Day clears the skip too', back(s), JSON.stringify(s));
  check('it keeps its cleaner', await page.evaluate(() => getPlan(workToday())['unit:u704'].assignedTo) === 'p1');

  // 4. A room that was only on today as an extra clean comes back as one.
  await setup();
  await page.evaluate(() => {
    const t = workToday(), u = { id: 'u901', unit: '901', type: 'office', freq: 'weekly', days: [(dowOf(t) + 3) % 7], lastCleaned: shiftDay(t, -1) };
    state.servicedUnits.push(u); toggleRoomOnToday('u901'); toggleSkipToday('u901'); toggleSkipToday('u901');
  });
  const x = await page.evaluate(() => { const u = state.servicedUnits.find((v) => v.id === 'u901'); return !skippedToday(u) && dueOnDay(u, workToday()) && !!getPlan(workToday())['unit:u901']; });
  check('an extra clean taken off and put back is on today again', x);

  // 5. Tomorrow: taken off on the board, ↺ under the board puts it back.
  await setup();
  await page.evaluate(() => {
    const d = shiftDay(workToday(), 1);
    getPlan(d)['unit:u705'] = { kind: 'unit', refId: 'u705', label: 'Unit 705', assignedTo: 'p1' };
    takeRoomOffDay(d, 'u705'); _boardDay = 1; render();
  });
  await page.waitForTimeout(150);
  check('tomorrow: the taken-off room is listed under the board', await page.locator('.bd-putback', { hasText: '705' }).count() === 1);
  await page.locator('.bd-putback', { hasText: '705' }).click(); await page.waitForTimeout(150);
  const tm = await page.evaluate(() => { const d = shiftDay(workToday(), 1); return !!getPlan(d)['unit:u705'] && !((state.planDropped || {})[d] || {})['unit:u705']; });
  check('tomorrow: ↺ puts it back on the plan', tm);

  check('no console errors', errs.length === 0, errs.join(' | '));
  const failed = results.filter((r) => !r[1]).length;
  console.log((results.length - failed) + ' passed, ' + failed + ' failed');
  await browser.close(); s0.close();
  process.exit(failed ? 1 : 0);
})();
