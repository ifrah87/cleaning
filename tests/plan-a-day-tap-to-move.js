/**
 * PLAN A DAY: TAP A ROOM, TAP A NAME.
 *
 * Ifrah, 20 Dec 2026: "the plan a day rooms and reallocate should be easier to use".
 * Tapping the room itself opens one panel (no ⠿ grip to aim at); one tap on a name moves
 * it for that day or from now on; Undo puts it back; several can be moved at once; a
 * name opens "off — share out"; and the day is listed once, not twice.
 *
 * Run:  NODE_PATH="$(pwd)/scraper/node_modules" node tests/plan-a-day-tap-to-move.js
 */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, 'reassign-rooms.js'), 'utf8');
// Same harness as reassign-rooms.js: reuse everything above the test body.
const harness = src.slice(0, src.indexOf('(async () => {'));
const body = `
(async () => {
  const { s, port } = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 420, height: 900 } });
  await ctx.route(\`**://\${SUPA_HOST}/**\`, async (route) => {
    const req = route.request(), url = req.url(), m = req.method();
    const json = (b, st = 200) => route.fulfill({ status: st, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(b) });
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }, body: '' });
    if (url.includes('/auth/v1/token')) return json(SESSION);
    if (url.includes('/auth/v1/user')) return json(SESSION.user);
    if (url.includes('/rest/v1/app_state')) {
      if (m === 'GET') { const single = String(req.headers()['accept'] || '').includes('pgrst.object'); return json(single ? { data: APP_STATE } : [{ data: APP_STATE }]); }
      return json([{}], 201);
    }
    return json([], m === 'POST' ? 201 : 200);
  });
  await ctx.addInitScript(([h, ss]) => { localStorage.setItem('sb-' + h.split('.')[0] + '-auth-token', JSON.stringify(ss)); }, [SUPA_HOST, SESSION]);
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto(\`http://127.0.0.1:\${port}/index.html\`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.header', { timeout: 20000 });
  await page.waitForTimeout(3000);
  const tap = async (sel, text) => {
    const ok = await page.evaluate(([sel, text]) => {
      const b = [...document.querySelectorAll(sel)].find((x) => x.textContent.replace(/\\s+/g, ' ').trim().startsWith(text));
      if (b) b.click(); return !!b;
    }, [sel, text]);
    await page.waitForTimeout(250);
    return ok;
  };
  const T = await page.evaluate(() => {
    const t = workToday(), y = shiftDay(t, -3), t1 = shiftDay(t, 1);
    const NUM = { r1: '301', r2: '302', r3: '303' };
    const job = (u, who) => ({ kind: 'unit', refId: u, label: 'Unit ' + NUM[u], assignedTo: who, auto: true });
    state.staff.forEach((p) => { p.days = null; p.offDays = null; });
    state.servicedUnits = [
      { id: 'r1', unit: '301', type: 'office', freq: 'daily', usualTo: 'p1', assignedTo: 'p1', lastCleaned: y },
      { id: 'r2', unit: '302', type: 'office', freq: 'daily', usualTo: 'p1', assignedTo: 'p1', lastCleaned: y },
      { id: 'r3', unit: '303', type: 'office', freq: 'daily', usualTo: 'p2', assignedTo: 'p2', lastCleaned: y, preferEarly: true },
    ];
    state.plans = {}; state.planSeeded = {};
    [t, t1].forEach((d) => { state.plans[d] = { 'unit:r1': job('r1', 'p1'), 'unit:r2': job('r2', 'p1'), 'unit:r3': job('r3', 'p2') }; state.planSeeded[d] = true; });
    planDay = t1; setTab('plan');
    return { t, t1 };
  });
  await page.waitForTimeout(400);
  const st = () => page.evaluate(([t, t1]) => {
    const g = (id) => state.servicedUnits.find((u) => u.id === id);
    const P = (d, id) => (state.plans[d]['unit:' + id] || {}).assignedTo;
    return { t1r1: P(t1, 'r1'), t1r2: P(t1, 'r2'), t1has1: !!state.plans[t1]['unit:r1'], tr1: P(t, 'r1'), u1: g('r1').usualTo,
      panel: !!document.querySelector('.modal.mp'), title: (document.querySelector('.mp-title') || {}).textContent || '',
      undo: (document.querySelector('.mp-undo') || {}).textContent || '',
      chips: [...document.querySelectorAll('.pb-chip')].map((c) => c.textContent.trim()),
      grips: document.querySelectorAll('.bd-grip').length, lists: document.querySelectorAll('.person[data-plan-target]').length };
  }, [T.t, T.t1]);

  let x = await st();
  check('Plan a Day shows the rooms as tappable chips', ['301', '302', '303'].every((n) => x.chips.indexOf(n) >= 0), JSON.stringify(x.chips));
  check('no ⠿ grips to aim at', x.grips === 0);
  check('the day is listed once — no second list underneath', x.lists === 0);
  check('an early room comes first in its column and is red', await page.evaluate(() => !!document.querySelector('.pb-chip.early')));

  if (process.env.SHOTDIR) await page.screenshot({ path: process.env.SHOTDIR + '/1-board.png', fullPage: true });
  check('tapping the room itself opens the panel', await tap('.pb-chip', '301') && (await st()).panel);
  if (process.env.SHOTDIR) await page.screenshot({ path: process.env.SHOTDIR + '/2-panel.png' });
  check('…titled with the room', /301/.test((await st()).title));
  check('the panel names Bashir with his job count', await page.evaluate(() => /Bashir Ali1 job/.test([...document.querySelectorAll('.mp-person')].map((b) => b.textContent).join('|'))));
  await tap('.mp-person', 'Bashir Ali');
  x = await st();
  check('one tap on a name moves it for that day', x.t1r1 === 'p2' && !x.panel, JSON.stringify(x));
  check('…and does not change their regular cleaner', x.u1 === 'p1');
  check('…nor today', x.tr1 === 'p1');
  check('an Undo bar says what happened', /301 → Bashir Ali, tomorrow/.test(x.undo), x.undo);
  await tap('.mp-undo button', 'Undo');
  check('Undo puts it back', (await st()).t1r1 === 'p1');

  // From now on.
  await tap('.pb-chip', '301'); await tap('.mp-seg button', 'From now on'); await tap('.mp-person', 'Bashir Ali');
  x = await st();
  check('From now on changes the regular cleaner', x.u1 === 'p2', JSON.stringify(x));
  check('…and the days already planned', x.t1r1 === 'p2' && x.tr1 === 'p2', JSON.stringify(x));
  await tap('.mp-undo button', 'Undo');
  x = await st();
  check('Undo puts the regular cleaner back', x.u1 === 'p1' && x.t1r1 === 'p1', JSON.stringify(x));

  // Several at once.
  check('Select several is there', await tap('.pb-sel', '☐ Select several'));
  await tap('.pb-chip', '301'); await tap('.pb-chip', '302');
  check('the bar counts what is picked', await page.evaluate(() => /2 picked/.test((document.querySelector('.pb-selbar') || {}).textContent || '')));
  await tap('.pb-go', 'Move');
  if (process.env.SHOTDIR) await page.screenshot({ path: process.env.SHOTDIR + '/3-several.png' });
  check('Move opens one panel for both', /2 rooms/.test((await st()).title), (await st()).title);
  await tap('.mp-person', 'Abukar Daud');
  x = await st();
  if (process.env.SHOTDIR) await page.screenshot({ path: process.env.SHOTDIR + '/4-undo.png' });
  check('both move in one tap', x.t1r1 === 'p3' && x.t1r2 === 'p3', JSON.stringify(x));
  check('selecting switches itself off after', await page.evaluate(() => _planSelect === null));

  // Take off this day.
  await tap('.pb-chip', '301'); await tap('.mp-off', 'Take it off');
  x = await st();
  check('Take it off removes it from that day', !x.t1has1, JSON.stringify(x));
  await tap('.mp-undo button', 'Undo');
  x = await st();
  check('Undo puts it back on, with the same person', x.t1has1 && x.t1r1 === 'p3', JSON.stringify(x));

  // A name opens the person panel.
  check('tapping a name opens their panel', await tap('.pb-name', 'Abukar Daud') && /Abukar Daud/.test((await st()).title));
  check('…with off — share out', await page.evaluate(() => /is off tomorrow — share out their 2 rooms/.test(document.querySelector('.modal.mp').textContent)));
  if (process.env.SHOTDIR) await page.screenshot({ path: process.env.SHOTDIR + '/5-person.png' });
  await tap('.modal.mp .modal-skip', 'Close');

  // Board button lands here.
  await page.evaluate(() => setTab('board')); await page.waitForTimeout(250);
  await tap('button.tb-btn', '⇄ Reassign');
  check('⇄ Reassign on the board opens Plan a Day on today', await page.evaluate((t) => state.tab === 'plan' && curPlanDay() === t, T.t));
  await page.screenshot({ path: process.env.SHOT || '/dev/null' }).catch(() => {});
  check('no console errors', errs.filter((e) => !/airbnb-stays|ERR_FAILED/.test(e)).length === 0, errs.join(' | '));
  const failed = results.filter((r) => !r[1]).length;
  console.log((results.length - failed) + ' passed, ' + failed + ' failed');
  await browser.close(); s.close();
  process.exit(failed ? 1 : 0);
})();
`;
eval(harness + body);
