// AI가 장애물에 막혔을 때 서 있는지 재요: 나와 AI 사이에 기둥을 두고 6초 동안 AI 자리·행동을 기록
const { chromium } = require('playwright');
const [SHOTS = '.', key = 'korea', aiKey = 'germany'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(600);
  for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key===k); }, key); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  for (let i=0;i<60;i++){ if (await p.evaluate(()=>G.run.phase==='fight')) break; await p.waitForTimeout(100); }
  // 가운데 위쪽 기둥(.5,.435) 양옆에 나와 AI
  await p.evaluate(([g1, g2]) => { const s = G.structures[0], h = G.hero, ai = G.fighters[1]; h.x = s.x - g1; h.y = s.y; ai.x = s.x + g2; ai.y = s.y; h.hp = h.maxHp = 1e6; window.__log = []; window.__iv = setInterval(() => { G.run.idleT = 0; const a = G.fighters[1]; window.__log.push([Math.round(a.x), Math.round(a.y), a.cmd.mx.toFixed(2), a.cmd.my.toFixed(2), a.cmd.melee ? 'M' : a.cmd.ranged ? 'R' : '-']); }, 250); }, [+process.env.GAP || 160, +process.env.GAP2 || 120]);
  await p.waitForTimeout(6000);
  const log = await p.evaluate(() => { clearInterval(window.__iv); return { log: window.__log, s: [Math.round(G.structures[0].x), Math.round(G.structures[0].y), Math.round(G.structures[0].hp)], hurt: Math.round(1e6 - G.hero.hp) }; });
  await p.screenshot({ path: SHOTS + '/aiblock.png' });
  let moved = 0; for (let i = 1; i < log.log.length; i++) moved += Math.hypot(log.log[i][0] - log.log[i-1][0], log.log[i][1] - log.log[i-1][1]);
  console.log(JSON.stringify({ structure: log.s, playerHurt: log.hurt, aiMoved: Math.round(moved), sample: log.log.filter((_, i) => i % 4 === 0), errs }));
  await b.close();
})();
