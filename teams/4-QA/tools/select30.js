// 3.1 장수 30명 처음부터 전부 고를 수 있다 · 1.1 모드 고르기에 모드 4개 — 새 저장소로 나라마다 고르기 → Enter → 대전 들어가는지
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/select30.js <캡처폴더>
const { chromium } = require('playwright'); const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  if (OUT) await p.screenshot({ path: `${OUT}/mode.png` });
  const modes = await p.evaluate(() => (UI.hits || []).filter(h => /mode|ai|online|team/i.test(String(h.id || ''))).map(h => h.id));
  const keys = await p.evaluate(() => DATA.COUNTRIES.map(c => c.key)); const bad = [];
  for (const k of keys) {
    await p.evaluate(k => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, k); await p.waitForTimeout(150); await p.keyboard.press('Enter');
    let ok = false; for (let i = 0; i < 80; i++) { const s = await p.evaluate(() => G.scene); if (s === 'map') await p.keyboard.press('Enter'); if ((s === 'play' || s === 'loading') && await p.evaluate(k => G.hero?.country?.key === k || G.country?.key === k, k)) { ok = true; break; } await p.waitForTimeout(150); }
    if (!ok) bad.push(k);
  }
  console.log(JSON.stringify({ n: keys.length, bad, modes, errs })); console.log(keys.length === 30 && !bad.length ? 'PASS' : 'FAIL'); await b.close();
})();
