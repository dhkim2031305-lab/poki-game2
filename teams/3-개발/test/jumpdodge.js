// 점프 중엔 바닥 스킬(장판·충격파)을 안 맞고, 근접 치기는 맞는지 (GDD 3-1, 사용자 2026-12-09)
//   2026-12-16: 스킬 무조건 맞음(12-14) 뒤로 점프 피하기는 ?sure=0 에서만 — 이 시험은 예전 규칙 길(점프·바닥 스킬 판정 코드)이 살아 있는지 봐요 (QA 요청)
// 사용: node teams/3-개발/test/jumpdodge.js  (npm run dev 켜 둔 채)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const CASES = [['germany', 1, 'KeyL'], ['canada', 2, 'Semicolon'], ['czechia', 1, 'KeyL']];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0;
  const run = async (key, keyName, jump, melee) => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1&sure=0&roof=0&ailv=5');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { G.dbgFreezeAi = true; const h = G.hero, ai = G.fighters[1]; ai.x = h.x + 60; ai.y = h.y; ai.hp = ai.maxHp = 1e6; });
    await p.waitForTimeout(3500);
    const scr = await p.evaluate(j => { const ai = G.fighters[1]; G.dbgSkillLog = []; ai.hp = ai.maxHp;
      if (j) setInterval(() => { ai.jumpT = 5; }, 30);   // 계속 공중 (느린 헤드리스 화면에서 0.35초가 한 장면에 끝나지 않게 길게)
      const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; }, jump);
    await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(150);
    if (melee) { for (let i = 0; i < 3; i++) { await p.keyboard.press('KeyJ'); await p.waitForTimeout(450); } await p.waitForTimeout(800); }
    else { await p.keyboard.press(keyName); await p.waitForTimeout(5000); }
    const r = await p.evaluate(m => m ? Math.round(G.fighters[1].maxHp - G.fighters[1].hp) : Math.round(G.dbgSkillLog.filter(x => x[2] === 'hero').reduce((s, x) => s + x[1], 0)), melee);
    await p.close(); return r;
  };
  for (const [key, n, k] of CASES) {
    const ground = await run(key, k, false), air = await run(key, k, true);
    out[`${key}-${n}`] = { ground, air };
    if (!(ground > 0 && air === 0)) fail++;
  }
  const g = await run('germany', null, false, true), a = await run('germany', null, true, true);
  out.melee = { ground: g, air: a }; if (!(g > 0 && a > 0)) fail++;
  // AI가 바닥 스킬 예고를 보고 점프하는지 (AI 안 멈춤)
  {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1&sure=0&roof=0&ailv=5');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    let jumped = 0;
    for (let t = 0; t < 3 && !jumped; t++) {
      await p.waitForTimeout(2500);
      const scr = await p.evaluate(() => { const ai = G.fighters[1]; G.aiJumpSeen = 0; clearInterval(G.aiJumpI); G.aiJumpI = setInterval(() => { if (ai.jumpT > 0) G.aiJumpSeen++; }, 15);
        const v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
      await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(100);
      await p.keyboard.press('KeyL'); await p.waitForTimeout(1500);
      jumped = await p.evaluate(() => G.aiJumpSeen);
      await p.evaluate(() => { G.hero.skillCd = 0; for (const k in G.hero.sCd || {}) G.hero.sCd[k] = 0; });
    }
    out.aiJump = jumped; if (!jumped) fail++;
    await p.close();
  }
  console.log(JSON.stringify(out)); console.log(fail ? `FAIL ${fail}` : 'PASS');
  await b.close(); process.exit(fail ? 1 : 0);
})();
