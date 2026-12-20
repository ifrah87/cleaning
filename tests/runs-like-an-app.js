/**
 * RUNS LIKE AN APP ON A PHONE (20 Dec 2026): the phone's back, the menu, the install note.
 *
 * Ifrah, 2026-12-16: "when I delete a room from the schedule why can't I add it again".
 * Only the ↺ under Skipped today cleared both marks a take-off leaves. ＋ under Not due
 * today and Plan a Day each left one behind, and the room never came back.
 *
 * Run:  NODE_PATH="$(pwd)/scraper/node_modules" node tests/runs-like-an-app.js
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
  staff: [{ id: 'p1', name: 'Amina Yusuf', crew: 'Team A', isCleaner: true, isLeader: true, floors: [] },
    { id: 'o1', name: 'Ayuub Abdifitah Ahmed', crew: 'Office', isCleaner: false },
    { id: 'o2', name: 'Omar Amir Ahmed', crew: 'Office', isCleaner: false },
    { id: 's1', name: 'Liiban Mahamud Hirsi', crew: 'Security/Mosque', isCleaner: false }],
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
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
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


  const tab = () => page.evaluate(() => state.tab);
  const tap = (sel, txt) => page.locator(sel, { hasText: txt }).first().click();
  await page.evaluate(() => { _navStack = []; state.tab = 'board'; render(); });
  check('a bar along the bottom on a phone', await page.locator('.mbar button').count() === 5);
  await tap('.mbar button', 'Team'); check('Team from the bar', await tab() === 'team');
  await tap('.mbar button', 'Tonight'); check('Tonight from the bar', await tab() === 'tonight');
  await page.goBack(); await page.waitForTimeout(200);
  check('the phone back goes to the page before (Team)', await tab() === 'team', await tab());
  await page.goBack(); await page.waitForTimeout(200);
  check('and back again to the board', await tab() === 'board', await tab());
  // Menu: open it, back closes it, the page stays.
  await tap('.mbar button', 'More'); await page.waitForTimeout(100);
  check('More opens the menu', await page.evaluate(() => _menuOpen));
  await page.goBack(); await page.waitForTimeout(200);
  check('back closes the menu and stays on the page', !(await page.evaluate(() => _menuOpen)) && await tab() === 'board');
  // Menu → a page → one back returns, not two.
  await tap('.mbar button', 'More'); await page.waitForTimeout(100);
  await page.locator('.nav-drawer button', { hasText: 'Rooms & schedules' }).click(); await page.waitForTimeout(200);
  check('a page from the menu', await tab() === 'rooms', await tab());
  await page.goBack(); await page.waitForTimeout(200);
  check('one back from it returns to the board', await tab() === 'board', await tab());
  // ✕ on the menu leaves no extra step behind.
  await tap('.mbar button', 'Team'); await tap('.mbar button', 'More'); await page.waitForTimeout(100);
  await page.locator('.nav-drawer button[aria-label="Close"]').click(); await page.waitForTimeout(250);
  check('✕ closes the menu', !(await page.evaluate(() => _menuOpen)) && await tab() === 'team', await tab());
  await page.goBack(); await page.waitForTimeout(200);
  check('then one back goes to the board', await tab() === 'board', await tab());
  // On-screen ‹ Back and the phone's back agree.
  await tap('.mbar button', 'Team'); await tap('.mbar button', 'Tonight');
  await page.locator('.tb-btn', { hasText: 'Back' }).click(); await page.waitForTimeout(250);
  check('‹ Back on screen goes to Team', await tab() === 'team', await tab());
  await page.goBack(); await page.waitForTimeout(200);
  check('then the phone back goes to the board', await tab() === 'board', await tab());
  // New page opens at the top.
  await page.evaluate(() => { state.tab = 'rooms'; render(); window.scrollTo(0, 400); });
  await tap('.mbar button', 'Team'); await page.waitForTimeout(100);
  check('a new page opens at its top', await page.evaluate(() => window.scrollY) === 0);
  // Install note: shown in a browser on a phone, gone for good once closed.
  check('the install note shows in the browser', await page.getByText('Use it as an app').count() === 1);
  await page.locator('button[aria-label="Close"]').first().click(); await page.waitForTimeout(150);
  await page.evaluate(() => render());
  check('closed, it stays gone', await page.getByText('Use it as an app').count() === 0);
  // One line per room and per person; a tap opens it; Find a room on Team.
  await page.evaluate(() => {
    const y = shiftDay(workToday(), -1);
    state.staff.push({ id: 'p2', name: 'Abdirahman Ahmed Omar', crew: 'Team B', isCleaner: true, isLeader: true });
    ['101', '704', '803'].forEach((n, i) => state.servicedUnits.push({ id: 'u' + n, unit: n, type: 'office', freq: 'daily', daysAuto: false, days: [0,1,2,3,4,5,6], lastCleaned: y, assignedTo: i ? 'p2' : 'p1', usualTo: i ? 'p2' : 'p1' }));
    state.tab = 'rooms'; render();
  });
  const vis = (txt) => page.locator('button:visible', { hasText: txt }).count();
  check('rooms start as one line each (no Remove showing)', await vis('Remove') === 0);
  await page.locator('.su-foldhd', { hasText: '704' }).click();
  check('a tap opens that room only', await vis('Remove') === 1 && await vis('Every other day') >= 1);
  await page.locator('.su-foldhd', { hasText: 'Change all' }).first().click();
  check('"Change all at once" opens the group controls', await vis('Cleaned today') === 1);
  await page.evaluate(() => { state.tab = 'team'; render(); });
  check('people start as one line each', await page.locator('button.freqmini:visible', { hasText: '704' }).count() === 0);
  await page.locator('input[placeholder^="Find a room"]').fill('704'); await page.waitForTimeout(150);
  const shown = await page.evaluate(() => [...document.querySelectorAll('.su-fold.open')].map((c) => c.textContent.slice(0, 40)));
  check('Find a room leaves only the person holding it, opened', shown.length === 1 && /Abdirahman/.test(shown[0]), JSON.stringify(shown));
  check('the box keeps focus while typing', await page.evaluate(() => document.activeElement && document.activeElement.placeholder.startsWith('Find a room')));
  check('no page errors', !errs.length, errs.join('\n'));
  await browser.close(); s0.close();
  const bad = results.filter((x) => !x[1]).length;
  console.log(`\n${results.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
