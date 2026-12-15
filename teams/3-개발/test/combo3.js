// 사용자 2026-12-08: 허공 2타 → 원거리 → 다음 치기 = 3타(기절)인지, 넓힌 맵·늘린 구조물 캡처
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || require('os').tmpdir();   // 캡처 기본 자리: 임시 폴더 (저장소 맨 위에 wide-1v1.png가 생기던 것)
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(600);
  for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key==='korea'); }); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(() => { G.dbgFreezeAi = true; }); await p.waitForTimeout(3200);
  const info = await p.evaluate(() => ({ field: [DATA.DUEL_FIELD.W, DATA.DUEL_FIELD.H], structures: G.structures.length }));
  await p.screenshot({ path: SHOTS + '/wide-1v1.png' });
  const out = [];
  const swing = async (key) => { await p.keyboard.down(key); await p.waitForTimeout(60); await p.keyboard.up(key); await p.waitForTimeout(300); };   // 이어치기 0.5초 안 (GDD 3-3 [제안], 2026-12-12)
  // 상대를 멀리 두고 허공 2번
  await p.evaluate(() => { const h = G.hero, ai = G.fighters[1]; ai.x = h.x + 600; ai.y = h.y; ai.hp = ai.maxHp = 1e6; });
  await swing('KeyJ'); out.push(await p.evaluate(() => 'air1 combo=' + G.hero.combo));
  await swing('KeyJ'); out.push(await p.evaluate(() => 'air2 combo=' + G.hero.combo));
  // (2026-12-12 이어치기 0.5초 규칙: 사이에 쏘기를 넣으면 시간이 지나 끊겨서 뺐어요)
  await p.waitForTimeout(50);
  await p.evaluate(() => { const h = G.hero, ai = G.fighters[1]; ai.x = h.x + 30; ai.y = h.y; h.dir = { x: 1, y: 0 }; });
  await p.mouse.move(900, 360);
  await p.evaluate(() => { window.__stun = 0; window.__iv = setInterval(() => { const s = G.fighters[1].statuses.stun; if (s && s.left > window.__stun) window.__stun = s.left; }, 16); });
  await swing('KeyJ'); await p.waitForTimeout(400); out.push(await p.evaluate(() => { clearInterval(window.__iv); return 'hit3 combo=' + G.hero.combo + ' 최대 기절=' + window.__stun.toFixed(2) + ' hp깎임=' + Math.round(1e6 - G.fighters[1].hp); }));
  await p.waitForTimeout(800);
  await swing('KeyJ'); out.push(await p.evaluate(() => { const a = G.fighters[1]; return 'next combo=' + G.hero.combo + ' stun=' + JSON.stringify(a.statuses.stun ? +a.statuses.stun.left.toFixed(2) : null); }));
  console.log(JSON.stringify({ info, out, errs }));
  await b.close();
})();
