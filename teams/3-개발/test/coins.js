// 화폐 주기(5초 첫 개, 10초마다, 최대 2개, 10초 뒤 사라짐)·예고 3·2·1 (GDD 2-11)
// 사용: node teams/3-개발/test/coins.js [캡처폴더]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const shots = process.argv[2], HX = +(process.argv[3] || 40);   // HX: 내 장수 x (멀리 두면 화면 밖 화살표)
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 50 && !(await p.evaluate(() => !!window.DATA)); i++) await p.waitForTimeout(100);
  await p.evaluate(() => { DATA.DUEL.zone = null; });   // 점령 구역 끔 (20초 넘게 도는 시험 — 밖 시계로 쓰러지지 않게, 2026-12-13)
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.keyboard.press('Enter');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(HX => { G.dbgFreezeAi = true; for (const f of G.fighters) { f.hp = f.maxHp = 1e6; } const h = G.hero; h.x = HX; h.y = 40; const ai = G.fighters[1]; ai.x = HX + 40; ai.y = 40; G.run.lastHurtT = 1e9; }, HX);
  const log = []; let shot = 0;
  for (let i = 0; i < 400; i++) {
    const s = await p.evaluate(() => { G.run.idleT = 0; return { t: +G.run.roundT.toFixed(2), n: G.items.filter(x => !x.stall).length, spawns: G.items.map(x => x.spawn), coin: G.run.coin, }; });
    log.push(s);
    if (shots && s.coin.x != null && s.coin.spawn - s.t < 2.5 && s.coin.spawn - s.t > 1.5 && shot < 2) { await p.screenshot({ path: `${shots}/coin-${HX}-${shot++}.png` }); }
    if (s.t > 37) break;
    await p.waitForTimeout(100);
  }
  const spawned = [...new Set(log.flatMap(l => l.spawns))].sort((a, b) => a - b);
  const maxN = Math.max(...log.map(l => l.n));
  const ok = spawned.length >= 3 && Math.abs(spawned[0] - 5) < .2 && spawned.slice(1).every((t, i) => Math.abs(t - spawned[i] - 10) < .2) && maxN <= 2 && !errs.length;
  console.log(JSON.stringify({ spawned, maxN, last: log.at(-1), errs }));
  console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1);
})();
