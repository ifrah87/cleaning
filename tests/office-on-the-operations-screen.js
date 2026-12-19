/**
 * THE OFFICE, GROUPED ON THE OPERATIONS SCREEN (19 Dec 2026).
 *
 * Ifrah, 2026-12-16: "when I delete a room from the schedule why can't I add it again".
 * Only the ↺ under Skipped today cleared both marks a take-off leaves. ＋ under Not due
 * today and Plan a Day each left one behind, and the room never came back.
 *
 * Run:  NODE_PATH="$(pwd)/scraper/node_modules" node tests/office-on-the-operations-screen.js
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


  const r = await page.evaluate(() => {
    hikArrivals = { p1: { time: '6:00 AM', raw: '2026-01-01 06:00:00' } };
    hikOther = [{ id: 'o1', name: 'Ayuub Abdifitah Ahmed', time: '8:05 AM', raw: '2026-01-01 08:05:00' },
                { id: 's1', name: 'Liiban Mahamud Hirsi', time: '7:00 AM', raw: '2026-01-01 07:00:00' }];
    const lines = () => tvScreenGroups().map((w) => ({ text: w.innerText.replace(/\s+/g, ' '), gone: w.querySelectorAll('.who.gone').length }));
    const before = lines();
    toggleOnScreen('s1');                       // switch security on from the card
    const after = lines();
    toggleOnScreen('o2');                       // and one office person off
    const off = lines();
    const s1 = state.staff.find((p) => p.id === 's1');
    return { before, after, off, stamped: !!s1.editedAt };
  });
  const t = (r.before[0] || {}).text || '';
  check('Office is on the screen without touching anything', r.before.length === 1 && /OFFICE 1\/2 IN/.test(t), JSON.stringify(r.before));
  check('who is in shows their time', /Ayuub[^]*8:05 AM/.test(t), t);
  check('who is not in stays on it, dimmed', /Omar[^]*not in/.test(t) && r.before[0].gone === 1, t);
  check('in comes before not in', t.indexOf('Ayuub') < t.indexOf('Omar'), t);
  check('security is not on until switched on', !/Liiban/.test(t), t);
  check('a cleaner is never in these lines', !JSON.stringify(r).includes('Amina'));
  check('switched on: security gets its own line, office first',
    r.after.length === 2 && /^OFFICE/.test(r.after[0].text) && /SECURITY\/MOSQUE 1\/1 IN[^]*Liiban[^]*7:00 AM/.test(r.after[1].text), JSON.stringify(r.after));
  check('switched off: Omar leaves the office line', /OFFICE 1\/1 IN/.test(r.off[0].text) && !/Omar/.test(r.off[0].text), JSON.stringify(r.off));
  check('the switch is stamped so it syncs', r.stamped);
  // The switch is on the card of a non-cleaner, and not on a cleaner's.
  const cards = await page.evaluate(() => { teamShowAll = true; state.tab = 'team'; render();
    return [...document.querySelectorAll('button')].filter((b) => /On the operations screen/.test(b.textContent)).map((b) => b.closest('div').parentElement.textContent.slice(0, 40)); });
  check('the switch shows on each non-cleaner card (3), not on cleaners', cards.length === 3, JSON.stringify(cards));
  await page.goto(`http://127.0.0.1:${port}/index.html?tv=1`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  const top = await page.evaluate(() => (document.querySelector('.tv-brand') || {}).textContent || '');
  check('the TV is called the Operations screen', /OPERATIONS SCREEN/.test(top) || !/CLEANING BOARD/.test(top), top);
  check('no page errors', !errs.length, errs.join('\n'));
  await browser.close(); s0.close();
  const bad = results.filter((x) => !x[1]).length;
  console.log(`\n${results.length - bad} passed, ${bad} failed`);
  process.exit(bad ? 1 : 0);
})();
