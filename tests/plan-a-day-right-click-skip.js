/**
 * PLAN A DAY: RIGHT-CLICK A ROOM TO SKIP IT FOR THE DAY.
 *
 * Ifrah, 23 Dec 2026: "I want to be able to right click to skip the day". Today: a skip
 * (back on its next day, not missed). A day ahead: off that day's plan, stays off through
 * the re-sync. Undo puts it back. A cleaned room is not skipped.
 *
 * Run:  NODE_PATH="$(pwd)/scraper/node_modules" node tests/plan-a-day-right-click-skip.js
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
  const rclick = async (text) => {
    const ok = await page.evaluate((text) => {
      const b = [...document.querySelectorAll('.pb-chip')].find((x) => x.textContent.trim().startsWith(text));
      if (b) b.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
      return !!b;
    }, text);
    await page.waitForTimeout(300);
    return ok;
  };
  const st = () => page.evaluate((T) => ({
    t1r1: !!getPlan(T.t1)['unit:r1'], t1r2: !!getPlan(T.t1)['unit:r2'],
    tr2: !!getPlan(T.t)['unit:r2'], tr3: !!getPlan(T.t)['unit:r3'],
    skip2: skippedOn(state.servicedUnits.find((u) => u.id === 'r2'), T.t),
    dropped1: !!(droppedFor(T.t1) || {})['unit:r1'],
    undo: (document.querySelector('.mp-undo, .pb-undo') || {}).textContent || (_mpUndo && _mpUndo.text) || '',
    panel: !!document.querySelector('.modal.mp'),
  }), T);

  // A day ahead.
  check('right-click on a room tomorrow finds it', await rclick('301'));
  let x = await st();
  check('…takes it off tomorrow', !x.t1r1 && x.dropped1, JSON.stringify(x));
  check('…leaves the other rooms', x.t1r2, JSON.stringify(x));
  check('…opens no panel', !x.panel);
  check('…and says so with Undo', /301 skipped, tomorrow/.test(x.undo), x.undo);
  await page.evaluate(() => resyncPlanDay(curPlanDay())); 
  check('…and stays off through the re-sync', !(await st()).t1r1);
  await page.evaluate(() => mpRunUndo()); await page.waitForTimeout(250);
  check('Undo puts it back on tomorrow', (await st()).t1r1);

  // Today.
  await page.evaluate((t) => { planDay = t; render(); }, T.t); await page.waitForTimeout(300);
  check('right-click on a room today finds it', await rclick('302'));
  x = await st();
  check('…skips it for today', x.skip2 && !x.tr2, JSON.stringify(x));
  check('…and says so', /302 skipped, today/.test(x.undo), x.undo);
  await page.evaluate(() => mpRunUndo()); await page.waitForTimeout(250);
  x = await st();
  check('Undo puts it back on today', !x.skip2 && x.tr2, JSON.stringify(x));

  // A cleaned room stays.
  await page.evaluate(() => { toggleServicedDone('r3'); render(); }); await page.waitForTimeout(300);
  await rclick('303');
  check('a room already cleaned today is not skipped', (await st()).tr3);
  await page.evaluate(() => { document.querySelectorAll('.modal-overlay').forEach((o) => o.remove()); });

  // 301 ON 23 DEC: skipped, yet carried from days it was planned and not cleaned, and
  // still in today's plan — and a second take-off put it back on.
  x = await page.evaluate((T) => {
    const y1 = shiftDay(T.t, -1), y2 = shiftDay(T.t, -2);
    const u = state.servicedUnits.find((v) => v.id === 'r1');
    u.lastCleaned = shiftDay(T.t, -3);
    [y1, y2].forEach((d) => { state.plans[d] = { 'unit:r1': { kind: 'unit', refId: 'r1', label: 'Unit 301', assignedTo: 'p1', auto: true } }; });
    skipRoomToday('r1');
    // the plan for today gets it back the way a synced copy did
    getPlan(T.t)['unit:r1'] = { kind: 'unit', refId: 'r1', label: 'Unit 301', assignedTo: 'p1' };
    const onList = () => todaysRoomList().some((v) => v.id === 'r1');
    const a = { skipped: skippedOn(u, T.t), onList: onList() };
    skipRoomToday('r1');                       // taken off a second time
    a.stillSkipped = skippedOn(u, T.t); a.onList2 = onList(); a.planGone = !getPlan(T.t)['unit:r1'];
    toggleSkipToday('r1');                     // ↺ puts it back
    a.back = onList() && !skippedOn(u, T.t);
    return a;
  }, T);
  check('a skipped room is off today even when planned and carried', x.skipped && !x.onList, JSON.stringify(x));
  check('taking it off again does not put it back', x.stillSkipped && !x.onList2 && x.planGone, JSON.stringify(x));
  check('↺ still puts it back', x.back, JSON.stringify(x));

  check('no console errors', errs.filter((e) => !/airbnb-stays|ERR_FAILED/.test(e)).length === 0, errs.join(' | '));
  const failed = results.filter((r) => !r[1]).length;
  console.log((results.length - failed) + ' passed, ' + failed + ' failed');
  await browser.close(); s.close();
  process.exit(failed ? 1 : 0);
})();
`;
eval(harness + body);
