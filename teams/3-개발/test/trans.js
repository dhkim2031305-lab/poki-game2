// 장수 초월 (사용자 2026-12-16 "캐릭터 초월 시키게해줘", 값은 개발 [제안] — 기획 GDD 대기)
//   ?trans=5 로 1대1 AI 경기: 내 장수만 5단계(상대 AI 0) · 체력 +10% · 스킬 횟수 6 · 범위 스킬 +10% · 발밑 고리·HUD ★5 캡처
//   ?trans=0: 그대로 · 같은 단계라도 사람 대 사람이면 능력치·스킬 강화 없음(겉모습만)
// 사용: node trans.js [캡처폴더=.]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', BASE = (process.env.G2 || 'http://localhost:8080') + '/web/';
async function play(b, q) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  await p.goto(BASE + q);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const chk = {}, out = {};
  const p5 = await play(b, '?trans=5&ailv=1'); await p5.evaluate(() => { G.dbgFreezeAi = true; }); await p5.waitForTimeout(800);
  out.t5 = await p5.evaluate(() => G.dbgTrans());
  const [me, foe] = out.t5;
  chk.me = me.trans === 5 && Math.abs(me.hp / me.base - 1.1) < .01 && me.skills[0] === 6 && me.skills[1] === 6 && Math.abs(me.range - 1.43) < .01;
  chk.foe = foe.trans === 0 && foe.hp === foe.base && foe.skills[0] === 5;
  await p5.screenshot({ path: `${SHOTS}/trans5.png` });
  await p5.screenshot({ path: `${SHOTS}/trans5-hud.png`, clip: { x: 0, y: 0, width: 420, height: 40 } });
  out.pvp = await p5.evaluate(() => { G.run.mode = 'pvp'; return G.dbgTrans()[0]; });   // 사람 대 사람이면 범위 강화 없음 (능력치는 새 라운드부터 — 여기선 범위만 봐요)
  chk.pvp = Math.abs(out.pvp.range - 1.3) < .01;
  const p0 = await play(b, '?trans=0'); out.t0 = await p0.evaluate(() => G.dbgTrans()[0]); chk.t0 = out.t0.trans === 0 && out.t0.hp === out.t0.base && out.t0.skills[0] === 5;
  chk.errs = !p5.errs.length && !p0.errs.length;
  const ok = Object.values(chk).every(Boolean);
  console.log(JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), ...out }));
  console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
