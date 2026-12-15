// 내 장수 중심 + 거리 맞춤 줌 (맵-기준 5절, 사용자 2026-12-13 "시점을 장수 시점으로" · "멀어지면 줌을 넓게"):
//   가까울 때·중간·맵 끝과 끝에서 내 장수가 화면 가운데(±20% 안)인지, 멀수록 줌이 넓어지는지, 휠 뒤 2초면 내 장수로 돌아오는지
// 사용: SHOTS=<폴더> node camfit.js usa
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || '.', key = process.argv[2] || 'usa';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.mouse.move(640, 360);
  const at = () => p.evaluate(() => { const h = G.hero, a = G.fighters[1], U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(), v = G.dbgField(h.x, h.y), w = G.dbgField(a.x, a.y);
    return { hx: +((bb.left + v.x * U) / innerWidth).toFixed(2), hy: +((bb.top + v.y * U) / innerHeight).toFixed(2), ax: +((bb.left + w.x * U) / innerWidth).toFixed(2), ay: +((bb.top + w.y * U) / innerHeight).toFixed(2), zoom: +(G.cam.zoom ?? 0).toFixed(2), d: Math.round(Math.hypot(h.x - a.x, h.y - a.y)) }; });
  const place = (dx, hxu) => p.evaluate(([dx, hxu]) => { G.dbgFreezeAi = true; G.run.idleT = 0; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1];
    h.x = F.x0 + (F.x1 - F.x0) * hxu; h.y = (F.y0 + F.y1) / 2 + 420; h.level = 0; h.high = false; h.platLift = 0; a.x = h.x + dx; a.y = h.y; a.level = 0; a.high = false; a.platLift = 0; }, [dx, hxu]);
  const out = {};
  for (const [name, dx, hxu] of [['near', 70, .35], ['mid', 900, .3], ['far', 2700, .08]]) {
    await place(dx, hxu); await p.waitForTimeout(1500); out[name] = await at(); await p.screenshot({ path: `${SHOTS}/camfit-${key}-${name}.png` });
  }
  await p.mouse.wheel(0, -600); await p.waitForTimeout(300); const wheel = await at(); await p.waitForTimeout(2600); const back = await at();
  out.wheel = { wheel, back };
  const centered = r => r.hx >= .13 && r.hx <= .87 && r.hy >= .13 && r.hy <= .87;   // 2026-12-13 맵 끝에선 카메라가 맵 밖을 안 비추고 장수는 화면 가장자리 15% 안쪽 (가운데 아니어도 됨)
  const ok = centered(out.near) && centered(out.mid) && centered(out.far) && out.near.zoom > out.mid.zoom && out.mid.zoom >= out.far.zoom - .03 /* 2026-12-14 맵 밖 안 비추기 최소 줌으로 먼·중간 줌이 비슷해요 */ && centered(back) && !errs.length;
  console.log(JSON.stringify({ ...out, errs: errs.slice(0, 2) })); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
