// 4.6 창이 포커스를 잃었다 돌아와도 눌린 채 남은 키가 없다 — D 누른 채 blur(키 뗌 놓침) → focus → 1초 뒤 장수가 계속 걷는지
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/blurkey.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene === 'map' ? 'map' : (G.scene === 'play' && G.run.phase === 'fight' ? 'f' : '')); if (s === 'f') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  const r = await p.evaluate(async () => { G.dbgFreezeAi = true; const h = G.hero, f = DATA.DUEL_FIELD.floor || { x0: 0, x1: 3000 }; h.x = (f.x0 + f.x1) / 2 - 300;
    const wait = ms => new Promise(r => setTimeout(r, ms)); const xs = h.x;
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'd' })); await wait(400); const xMove = h.x;
    window.dispatchEvent(new Event('blur')); document.dispatchEvent(new Event('visibilitychange')); await wait(100); window.dispatchEvent(new Event('focus'));   // keyup 없이 포커스 잃음
    await wait(300); const x0 = h.x; await wait(1000); const x1 = h.x;
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'd' })); return { start: Math.round(xs), moved: Math.round(xMove), x0: Math.round(x0), x1: Math.round(x1), stuck: Math.abs(x1 - x0) > 20 }; });
  console.log(JSON.stringify({ r, errs })); console.log(!r.stuck && r.moved - r.start > 20 ? "PASS" : (r.stuck ? "FAIL stuck" : "FAIL D 키가 안 먹음")); await b.close();
})();
