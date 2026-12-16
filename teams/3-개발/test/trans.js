// 장수 초월 (GDD 1-E, 사용자 2026-12-16): 게임 1에서 초월한 나라 = 게임 2 내 장수 능력치가 미국(1위) 값으로 · 사람만·모든 모드 · 미국은 [제안] 범위 스킬 +10%
//   ① ?trans=1 독일: 체력·F가 미국 값, 상대 AI는 그대로 ② 사람 대 사람으로 바꿔도 그대로(모든 모드) ③ ?trans=0 그대로 ④ ?trans=1 미국: 능력치 그대로·범위 1.43 ⑤ HUD ★·발밑 고리 캡처
// 사용: node trans.js [캡처폴더=.]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', BASE = (process.env.G2 || 'http://localhost:8080') + '/web/';
async function play(b, q, key) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  await p.goto(BASE + q);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; });
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const chk = {}, out = {};
  const usaHp = 390;
  const p1 = await play(b, '?trans=1&ailv=1', 'germany'); await p1.waitForTimeout(800);
  out.de = await p1.evaluate(() => G.dbgTrans());
  const [me, foe] = out.de;
  chk.me = me.trans === 1 && me.hp === usaHp && me.hp > me.base && Math.abs(me.range - 1.3) < .01;
  chk.foe = !foe.trans && foe.hp === foe.base;
  await p1.screenshot({ path: `${SHOTS}/trans-germany.png` });
  await p1.screenshot({ path: `${SHOTS}/trans-hud.png`, clip: { x: 0, y: 0, width: 420, height: 40 } });
  out.pvp = await p1.evaluate(() => { G.run.mode = 'pvp'; return G.dbgTrans()[0]; }); chk.pvp = out.pvp.trans === 1 && out.pvp.hp === usaHp;
  const p0 = await play(b, '?trans=0', 'germany'); out.off = await p0.evaluate(() => G.dbgTrans()[0]); chk.off = !out.off.trans && out.off.hp === out.off.base;
  const pu = await play(b, '?trans=1', 'usa'); out.usa = await pu.evaluate(() => G.dbgTrans()[0]); chk.usa = out.usa.trans === 1 && out.usa.hp === out.usa.base && Math.abs(out.usa.range - 1.43) < .01;
  chk.errs = ![p1, p0, pu].some(p => p.errs.length);
  const ok = Object.values(chk).every(Boolean);
  console.log(JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), ...out }));
  console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
