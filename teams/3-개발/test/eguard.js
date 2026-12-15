// E 키 막기·폰 방패 버튼 (사용자 2026-12-14 "E 추가, 둘 다"·"방패 버튼 추가"): E를 누르는 동안 막기 — 멀리 있는 상대 스킬도 피해 0, 치기 못 함, 이동 50% · 폰 방패 버튼 자리·그림
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => ({ sc: G.scene, ph: G.run?.phase })); if (s.sc === 'map') await p.keyboard.press('Enter'); if (s.sc === 'play' && s.ph === 'fight') break; await p.waitForTimeout(100); }
  const out = {};
  await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; const h = G.hero, a = G.fighters[1]; h.x = 1200; h.y = 900; a.x = 1900; a.y = 900; for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.inv = 0; } a.skillsLeft = { 1: 9, 2: 9 }; G.__hp0 = h.hp; });
  await p.keyboard.down('KeyE'); await p.waitForTimeout(200);
  out.guarding = await p.evaluate(() => ({ g: G.hero.guarding, dir: [+G.hero.dir.x.toFixed(2), +G.hero.dir.y.toFixed(2)] }));
  const x0 = await p.evaluate(() => G.hero.x); await p.keyboard.down('KeyA'); await p.waitForTimeout(500); await p.keyboard.up('KeyA');
  out.backstep = Math.round(await p.evaluate(() => G.hero.x) - x0);
  await p.keyboard.press('KeyJ'); await p.waitForTimeout(100); out.swingWhileGuard = await p.evaluate(() => !!G.hero.swing);
  await p.keyboard.up('KeyE'); await p.waitForTimeout(200);
  await p.evaluate(() => { G.fighters[1].heroSkill = null; G.fighters[1].x = G.hero.x + 900; }); const x1 = await p.evaluate(() => G.hero.x); await p.keyboard.down('KeyA'); await p.waitForTimeout(250); out.guardWhileWalk = await p.evaluate(() => G.hero.guarding); await p.waitForTimeout(250); await p.keyboard.up('KeyA');
  out.walk = Math.round(await p.evaluate(() => G.hero.x) - x1);
  // 상대(멀리 700)가 스킬 — 내가 E로 막으면 0 (AI를 잠깐 풀어 스킬만 쓰게)
  await p.keyboard.down('KeyE'); await p.waitForTimeout(150);
  await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; a.x = h.x + 700; a.y = h.y; G.__hp0 = h.hp; G.dbgFreezeAi = false; G.dbgSkill(1, 1, { x: h.x, y: h.y }); });
  await p.waitForTimeout(150); await p.evaluate(() => { G.dbgFreezeAi = true; });
  for (let i = 0; i < 30; i++) { await p.waitForTimeout(100); await p.evaluate(() => { G.dbgFreezeAi = false; setTimeout(() => { G.dbgFreezeAi = true; }, 60); }); }
  out.skillLostGuard = await p.evaluate(() => Math.round(G.__hp0 - G.hero.hp));
  await p.keyboard.up('KeyE');
  // 폰 방패 버튼
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); const q = await ctx.newPage();
  await q.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 150; i++) { if (await q.evaluate(() => window.G && G.scene === 'title')) break; await q.waitForTimeout(200); }
  await q.touchscreen.tap(422, 200); await q.waitForTimeout(500);
  for (let i = 0; i < 10 && !(await q.evaluate(() => G.scene === 'select')); i++) { await q.keyboard.press('Enter'); await q.waitForTimeout(400); }
  await q.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'germany'); }); await q.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { const s = await q.evaluate(() => ({ sc: G.scene, ph: G.run?.phase })); if (s.sc === 'map') await q.keyboard.press('Enter'); if (s.sc === 'play' && s.ph === 'fight') break; await q.waitForTimeout(100); }
  await q.waitForTimeout(500); await q.screenshot({ path: process.argv[2] ? process.argv[2] + '/shield-btn.png' : '/tmp/shield-btn.png' });
  out.shieldBtn = await q.evaluate(() => { const b = G.btnPos().shield; return b && { x: Math.round(b.x), y: Math.round(b.y), r: Math.round(b.r) }; });
  const ok = out.guarding.g && out.backstep < 0 && out.walk < out.backstep * 1.5 && !out.swingWhileGuard && !!out.shieldBtn && !errs.length;
  console.log(JSON.stringify({ ...out, errs: errs.slice(0, 2) })); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
