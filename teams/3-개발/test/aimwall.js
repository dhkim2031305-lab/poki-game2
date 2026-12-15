// 스킬 조준 = 커서가 닿는 면 (사용자 2026-12-13 "선택한 곳 위쪽에 나가요"): 커서 → 조준점 → 다시 화면 높이(fitLift)를 찍어요. 옆벽 위 커서는 벽 위·벽 앞 중 가까운 쪽
// 사용: [FLAT=1] node aimwall.js <나라> <캡처폴더>
const { chromium } = require('playwright');
const key = process.argv[2] || 'germany', SH = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/' + (process.env.FLAT ? '?flat=1' : ''));
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { DATA.DUEL.zone = null; G.dbgFreezeAi = true; const F = DATA.DUEL_FIELD.floor, h = G.hero; h.x = (F.x0 + F.x1) / 2 - 250; h.y = (F.y0 + F.y1) / 2 + 100; h.level = 0; h.high = false; h.platLift = 0; });
  await p.waitForTimeout(1500);
  // 화면 점들을 골라 커서 → 조준점 → 다시 화면으로
  const pts = [[800, 300], [600, 250]];
  const sc = await p.evaluate(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { w: c.width, h: c.height, cw: r.width, ch: r.height, dpr: devicePixelRatio }; });
  console.log(JSON.stringify(sc));
  let i = 0;
  for (const [x, y] of pts) {
    await p.evaluate(() => { const h = G.hero; h.skillsLeft[1] = 9; h.skillsLeft[2] = 9; h.skillT = 0; G.run.idleT = 0; });
    await p.mouse.move(x, y); await p.waitForTimeout(150);
    await p.keyboard.down('l'); await p.waitForTimeout(400); await p.screenshot({ path: SH + '/aim-' + key + '-' + i + '-hold.png' });
    const r = await p.evaluate(() => { const m = G.dbgMouse(), a = G.dbgAim(), t = a && a.t; const lift = t ? (t.lift ?? 0) : 0; const k = t ? G.dbgTop(t.x, t.y) : 0; const L = DATA.DUEL.landmark; return { msx: m.sx, msy: m.sy, t, k, lv: L && [L.h1, (L.up||[]).map(u => u.hh)], back0: t && G.dbgField(t.x, t.y, 0), fitLift: t && (() => { let lo = 0, hi = 800; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (G.dbgField(t.x, t.y, mid).y > m.sy) lo = mid; else hi = mid; } return Math.round(lo); })() }; });
    console.log(x, y, JSON.stringify(r));
    await p.keyboard.up('l');
    for (const ms of [100, 200, 300, 400, 500, 600, 700, 800]) { await p.waitForTimeout(90); await p.screenshot({ path: SH + '/aim-' + key + '-' + i + '-' + ms + '.png' }); }
    i++; await p.waitForTimeout(1500);
  }
  console.log(JSON.stringify(errs.slice(0, 3))); await b.close();
})();
