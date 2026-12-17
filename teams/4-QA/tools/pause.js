// 1.4 다시 하기 뒤 이전 경기 값이 안 남음 · 1.7 AI전 Esc 일시정지 동안 시간·AI·쿨이 멈춤
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/pause.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
  const toFight = async () => { for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene === 'map' ? 'map' : (G.scene === 'play' && G.run.phase === 'fight' ? 'f' : '')); if (s === 'f') return; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(150); } };
  await toFight(); await p.waitForTimeout(1500);
  // 1.7 일시정지
  const snap = () => p.evaluate(() => { const a = G.fighters[1]; return { roundT: +G.run.roundT.toFixed(2), ax: Math.round(a.x), ay: Math.round(a.y), paused: !!G.paused, dashRefill: +(G.hero.dashRefill || 0).toFixed(2) }; });
  await p.evaluate(() => { G.hero.dashCharges = 0; G.hero.dashRefill = 0; });
  await p.keyboard.press('Escape'); await p.waitForTimeout(300); const s0 = await snap(); await p.waitForTimeout(3000); const s1 = await snap();
  await p.keyboard.press('Escape'); await p.waitForTimeout(1500); const s2 = await snap();
  const pauseOk = s0.paused && s1.paused && s0.roundT === s1.roundT && s0.ax === s1.ax && s0.ay === s1.ay && s0.dashRefill === s1.dashRefill && !s2.paused && s2.roundT > s1.roundT;
  // 1.4 경기 끝 → 다시 하기
  await p.evaluate(() => { G.hero.hp = G.hero.maxHp * .3; G.hero.skillsLeft[1] = 1; });
  for (let i = 0; i < 900; i++) { const s = await p.evaluate(() => { if (G.scene === 'map') return 'map'; if (G.itemPick) return 'card'; if (G.scene === 'play' && G.run.phase === 'fight') { G.hero.skillsLeft[1] = 1; const a = G.fighters[1]; if (!a.dead) a.hp = 0; } return G.scene; });
    if (s === 'map') await p.keyboard.press('Enter'); if (s === 'card') await p.keyboard.press('Digit1'); if (s === 'result') break; await p.waitForTimeout(120); }
  await p.waitForTimeout(900); await p.keyboard.press('Enter'); await toFight();
  const r = await p.evaluate(() => ({ hp: Math.round(G.hero.hp), max: Math.round(G.hero.maxHp), sk: G.hero.skillsLeft, wins: G.run.wins, round: G.run.round, cards: Object.keys(G.hero.cards || G.hero.itemCards || {}).length }));
  const restartOk = r.hp === r.max && r.sk[1] === 5 && r.wins.join() === '0,0' && r.round === 1;
  console.log(JSON.stringify({ s0, s1, s2, r, errs })); console.log([pauseOk ? '1.7 ✅' : '1.7 ❌', restartOk ? '1.4 ✅' : '1.4 ❌'].join(' · ')); await b.close();
})();
