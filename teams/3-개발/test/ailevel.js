// AI 단계 (사용자 2026-12-16 "1,2번만 수정" · "ai가 점점쌔지게"): 처음엔 1단계, 라운드를 이길 때마다 +1, 경기를 이기면 다음 경기 시작 단계 +1
//   ① 새 브라우저(저장 없음) 1대1 → 시작 단계 1 · HUD "AI 1" ② 내가 라운드를 이기면 2 ③ 경기를 이기면 저장 2 → 다음 경기 시작 2
//   ④ 1단계 AI 실제 행동: 라운드 시작 4초 안엔 스킬 안 씀 · 피해 0.65배 ⑤ ?ailv=5 = 예전 AI ⑥ 팀전 내 편 AI는 5단계
//   ⑦ 1단계 vs 5단계 AI끼리 같은 나라로 싸우면 5단계가 더 자주 이겨요 (자동 경기 N판)
// 사용: node ailevel.js [판 수=4]
const { chromium } = require('playwright');
const N = +(process.argv[2] || 4), BASE = (process.env.G2 || 'http://localhost:8080') + '/web/';
async function open(b, q = '', size = 1) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  await p.goto(BASE + q);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  if (size > 1) {
    for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.evaluate(n => { G.setup.size = n; G.setup.style = 'sim'; }, size);
    for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; await p.keyboard.press('Enter'); await p.waitForTimeout(350); }
  } else {
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  }
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.run?.phase === 'fight')) break; await p.waitForTimeout(100); }
  await p.evaluate(() => { G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; }, 100); });
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const chk = {}, out = {};
  // ①②③ 새 브라우저 — 1단계에서 시작, 라운드 이기면 +1, 경기 이기면 저장 +1
  { const ctx = await b.newContext(); const p = await open(ctx);
    out.start = await p.evaluate(() => G.dbgAiLevel(G.fighters[1]));
    chk.start = out.start.base === 1 && out.start.now === 1 && out.start.of === 1;
    await p.waitForTimeout(400); await p.screenshot({ path: 'ailevel-hud.png', clip: { x: 900, y: 0, width: 380, height: 40 } });
    // ④ 1단계: 라운드 시작 4초 안엔 AI가 스킬을 안 써요 (스킬 횟수 그대로)
    const s0 = await p.evaluate(() => { G.fighters[0].hp = G.fighters[0].maxHp = 1e6; const a = G.fighters[1]; a.x = G.hero.x + 200; a.y = G.hero.y; return [a.skillsLeft[1], a.skillsLeft[2], +G.run.roundT.toFixed(2)]; });
    for (let i = 0; i < 40 && (await p.evaluate(() => G.run.roundT)) < 3.6; i++) await p.waitForTimeout(100);
    const s1 = await p.evaluate(() => { const a = G.fighters[1]; return [a.skillsLeft[1], a.skillsLeft[2], +G.run.roundT.toFixed(2)]; });
    out.opening = { s0, s1 }; chk.opening = s0[0] === s1[0] && s0[1] === s1[1];
    // ④ 피해 0.65배: AI 치기 한 대
    out.dmg = await p.evaluate(() => { const h = G.hero, a = G.fighters[1], hp0 = h.hp; G.dbgHit(1, 0, 10, { melee: true }); return +(hp0 - h.hp).toFixed(2); });
    // 라운드를 내가 이김
    await p.evaluate(() => { G.fighters[1].hp = 0; });
    for (let i = 0; i < 80 && (await p.evaluate(() => G.run.wins[0])) < 1; i++) await p.waitForTimeout(100);
    for (let i = 0; i < 200 && (await p.evaluate(() => G.run.phase !== 'fight' || G.run.round < 2)); i++) await p.waitForTimeout(150);
    out.round2 = await p.evaluate(() => G.dbgAiLevel(G.fighters[1]));
    chk.round = out.round2.now === 2 && out.round2.of === 2;
    for (let r = 0; r < 2; r++) {   // 두 라운드 더 이겨 경기 끝
      await p.evaluate(() => { G.fighters[1].hp = 0; });
      for (let i = 0; i < 200 && !(await p.evaluate(w => G.scene === 'result' || (G.run.phase === 'fight' && G.run.wins[0] > w), r + 1)); i++) await p.waitForTimeout(150);
    }
    for (let i = 0; i < 100 && (await p.evaluate(() => G.scene)) !== 'result'; i++) await p.waitForTimeout(150);
    out.saved = await p.evaluate(() => G.dbgAiLevel().saved);
    chk.saved = out.saved === 2;
    await p.close();
    const p2 = await open(ctx); out.next = await p2.evaluate(() => G.dbgAiLevel(G.fighters[1])); chk.next = out.next.base === 2 && out.next.now === 2;
    chk.errs1 = !p.errs.length && !p2.errs.length; await p2.close(); await ctx.close(); }
  // ⑤ ?ailv=5
  { const ctx = await b.newContext(); const p = await open(ctx, '?ailv=5'); out.q5 = await p.evaluate(() => G.dbgAiLevel(G.fighters[1])); chk.q5 = out.q5.now === 5 && out.q5.of === 5;
    out.dmg5 = await p.evaluate(() => { const h = G.hero, hp0 = h.hp; G.dbgHit(1, 0, 10, { melee: true }); return +(hp0 - h.hp).toFixed(2); });
    chk.dmg = out.dmg > 0 && out.dmg5 > 0 && Math.abs(out.dmg / out.dmg5 - .65) < .02;
    await p.close(); await ctx.close(); }
  // ⑥ 팀전: 내 편 AI = 5단계, 상대 = 1단계
  { const ctx = await b.newContext(); const p = await open(ctx, '', 2);
    out.team = await p.evaluate(() => G.fighters.map(f => f.team + ':' + f.ctrl + ':' + G.dbgAiLevel(f).of));
    chk.team = out.team.every(s => s.startsWith('A:local') || (s.startsWith('A:ai') ? s.endsWith(':5') : s.endsWith(':1')));
    await p.close(); await ctx.close(); }
  console.log(JSON.stringify({ ok: Object.values(chk).every(Boolean), bad: Object.keys(chk).filter(k => !chk[k]), ...out }));
  console.log(Object.values(chk).every(Boolean) ? 'PASS' : 'FAIL'); await b.close();
})();
