// HUD v3 캡처 (ui.md 7-0, 2026-12-13): PC 1대1 · PC 팀전 3대3 · 폰 가로 — 점령 구역 켜진 뒤(라운드 11초) · 장수 화면 키(px)도 재요
// 사용: node hudcap.js <캡처폴더>
const { chromium, devices } = require('playwright');
const SHOTS = process.argv[2] || '.';
async function toPlay(p, key, touch) {
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  if (touch) { await p.evaluate(() => { G.touchUI = true; }); await p.touchscreen.tap(400, 200); } else await p.mouse.click(640, 400);
  await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
}
async function waitFight(p) { for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); } }
const setup = p => p.evaluate(() => { G.dbgFreezeAi = true; for (const f of G.fighters) { f.hp = f.maxHp; } G.fighters[1] && (G.fighters[1].hp = G.fighters[1].maxHp * .6); G.run.roundT = 11; G.run.idleT = 0; });
const height = p => p.evaluate(() => { const h = G.hero, a = G.dbgField(h.x, h.y), cv = document.querySelector('canvas').getBoundingClientRect(), U = Math.min(innerWidth / 844, innerHeight / 390); return { foot: a, zoom: G.cam?.zoom }; });
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {};
  { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await toPlay(p, 'korea'); await waitFight(p); await p.waitForTimeout(600); await p.screenshot({ path: SHOTS + '/hud-pc-start.png' });   // 라운드 시작 카메라 (내 장수 가운데 쪽)
    await p.evaluate(() => { G.run.roundT = 4.5; }); await p.waitForTimeout(700); await p.screenshot({ path: SHOTS + '/hud-pc-coin.png' });   // 화폐 예고 문구 + 땅 위 3·2·1
    await setup(p); await p.waitForTimeout(1200);
    out.pc = { ...(await height(p)), errs: errs.slice(0, 2) }; await p.screenshot({ path: SHOTS + '/hud-pc-1v1.png' }); await p.close(); }
  { const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.evaluate(() => { G.setup.size = 3; G.setup.style = 'sim'; }); await p.keyboard.press('Enter'); await p.waitForTimeout(400); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    await waitFight(p); await setup(p); await p.waitForTimeout(1200);
    out.team = { errs: errs.slice(0, 2) }; await p.screenshot({ path: SHOTS + '/hud-pc-team.png' }); await p.close(); }
  { const ctx = await b.newContext({ ...devices['iPhone 13 landscape'] }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await toPlay(p, 'usa', true); await waitFight(p); await p.evaluate(() => { G.touchUI = true; }); await setup(p); await p.waitForTimeout(1200);
    out.phone = { errs: errs.slice(0, 2) }; await p.screenshot({ path: SHOTS + '/hud-phone.png' }); await ctx.close(); }
  console.log(JSON.stringify(out)); await b.close();
})();
