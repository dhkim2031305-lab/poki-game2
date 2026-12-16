// 충전식 대시 (사용자 2026-12-16 "제안대로", 기획 GDD 3절): 최대 2칸 · 쓰면 1칸 · 빈 칸은 4초마다 1칸 · 연속 간격 0.3초 · 카드 '대시 +1' = 최대 +1 · AI도 같은 규칙
//   ① 시작 2칸 ② 대시 2번(0.35초 간격) → 0칸 ③ 0칸이면 대시 안 나감 ④ 4초 뒤 1칸, 8초 뒤 2칸 ⑤ 대시 +1 카드 → 3칸 ⑥ 발밑 점·폰 대시 버튼 캡처 ⑦ AI 대시도 칸을 써요
// 사용: node dashcharge.js [캡처폴더=.]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', BASE = (process.env.G2 || 'http://localhost:8080') + '/web/?flat=1&ailv=5';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.__idle = setInterval(() => { if (!G.run) return; G.run.idleT = 0; for (const f of G.fighters) f.hp = f.maxHp = 1e6; const a = G.fighters[1]; a.skillsLeft = [0, 0]; a.itemSkills = []; }, 100); });
  for (let i = 0; i < 40 && (await p.evaluate(() => G.hero.stun > 0 || !!G.hero.react || !!G.hero.cast)); i++) await p.waitForTimeout(250);
  const chk = {}, log = {}, d = () => p.evaluate(() => G.dbgDash());
  const dash = () => p.evaluate(() => { const n = G.hero.dashCount; G.dbgAct({ k: 'dash', x: 1, y: 0 }); return n; });
  const count = () => p.evaluate(() => G.hero.dashCount);
  log.start = await d(); chk.start = log.start.left === 2 && log.start.max === 2;
  await p.screenshot({ path: `${SHOTS}/dash-dots-2.png` });
  const n0 = await dash(); await p.waitForTimeout(350); await dash(); await p.waitForTimeout(350);
  log.after2 = { ...(await d()), dashes: (await count()) - n0 }; chk.two = log.after2.dashes === 2 && log.after2.left === 0;
  await p.screenshot({ path: `${SHOTS}/dash-dots-0.png` });
  const n1 = await count(); await dash(); await p.waitForTimeout(350);
  log.empty = { ...(await d()), dashes: (await count()) - n1 }; chk.empty = log.empty.dashes === 0;
  await p.waitForTimeout(4300); log.t4 = await d(); chk.t4 = log.t4.left === 1;
  await p.screenshot({ path: `${SHOTS}/dash-dots-1.png` });
  await p.waitForTimeout(4300); log.t8 = await d(); chk.t8 = log.t8.left === 2;
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'dashplus')); log.card = await d(); chk.card = log.card.max === 3 && log.card.left === 3;
  await p.screenshot({ path: `${SHOTS}/dash-dots-3.png` });
  // AI: 칸이 없으면 AI도 대시 못 해요
  log.ai = await p.evaluate(async () => { const a = G.fighters[1]; a.dashCharges = 0; a.dashRefill = 0; const n = a.dashCount; G.dbgFreezeAi = false; await new Promise(r => setTimeout(r, 1500)); const used0 = a.dashCount - n; G.dbgFreezeAi = true; return { used0, left: a.dashCharges }; });
  chk.ai = log.ai.used0 === 0;
  chk.errs = !errs.length;
  const ok = Object.values(chk).every(Boolean);
  console.log(JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), log, errs: errs.slice(0, 2) }));
  console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
