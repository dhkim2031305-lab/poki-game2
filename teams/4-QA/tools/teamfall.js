// B2-014 확인: 팀전 2대2에서 싸움 중 상대 하나 체력 0 → 라운드 안 끝난 채 그 장수 deadT가 늘고(쓰러짐 모습) 캡처
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/teamfall.js <캡처폴더>
const { chromium } = require('playwright'); const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://localhost:8080/web/'); for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.evaluate(() => { G.setup.size = 2; }); await p.keyboard.press('Enter'); await p.waitForTimeout(400); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  const r0 = await p.evaluate(() => { G.dbgFreezeAi = true; const foes = G.fighters.filter(f => f.team !== G.hero.team); foes[0].hp = 0; return { n: G.fighters.length, foes: foes.length }; });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => { const foes = G.fighters.filter(f => f.team !== G.hero.team); return { phase: G.run.phase, dead: foes.map(f => f.dead), deadT: foes.map(f => +(f.deadT || 0).toFixed(2)) }; });
  if (OUT) await p.screenshot({ path: `${OUT}/teamfall.png` });
  const ok = r.phase === 'fight' && r.dead[0] && r.deadT[0] > 0.6;
  console.log(JSON.stringify({ r0, r })); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
