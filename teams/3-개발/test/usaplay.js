// 미국 맵 한 판 돌려 보기 (사용자 2026-12-14 "버그 엄청 많아 보인다", 기획 전달): 내 장수는 AI가 대신 움직이고(자동), 2초마다 화면·층·자리·카메라를 기록해요
// 사용: node usaplay.js <캡처폴더> [초=40] [내나라=usa]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', SECS = +(process.argv[3] || 40), KEY = process.argv[4] || 'usa';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, KEY); await p.keyboard.press('Enter');
  let introShot = false;
  for (let i = 0; i < 300; i++) {
    const s = await p.evaluate(() => ({ scene: G.scene, phase: G.run?.phase }));
    if (s.scene === 'map') await p.keyboard.press('Enter');
    if (s.scene === 'play' && !introShot && s.phase !== 'fight') { await p.screenshot({ path: `${SHOTS}/usaplay-00-intro.png` }); introShot = true; }
    if (s.scene === 'play' && s.phase === 'fight') break;
    await p.waitForTimeout(100);
  }
  const start = await p.evaluate(() => ({ map: G.run.map?.key, f: G.fighters.map(f => ({ k: f.country.key, x: Math.round(f.x), y: Math.round(f.y), lvl: f.level })), zone: G.dbgZoneC?.() }));
  await p.screenshot({ path: `${SHOTS}/usaplay-01-fight.png` });
  await p.evaluate(() => { G.hero.ctrl = 'ai'; });   // 내 장수도 AI가 (사람처럼 계단·사다리·점프·스킬 씀)
  const log = [];
  for (let t = 0; t < SECS; t += 2) {
    await p.waitForTimeout(2000);
    const s = await p.evaluate(() => ({ t: +G.combatT?.toFixed(1), scene: G.scene, phase: G.run?.phase, round: G.run?.round, cam: G.cam && { x: Math.round(G.cam.x), y: Math.round(G.cam.y), z: +(G.cam.zoom || 1).toFixed(2) },
      f: G.fighters.map(f => ({ k: f.country.key, x: Math.round(f.x), y: Math.round(f.y), lvl: f.level, lift: Math.round(f.platLift || 0), hp: Math.round(f.hp), ramp: f.ramp?.kind || null, react: f.react?.kind || null, dead: !!f.dead })) }));
    log.push(s);
    await p.screenshot({ path: `${SHOTS}/usaplay-${String(t + 2).padStart(2, '0')}s.png` });
    if (s.scene !== 'play') break;
  }
  console.log(JSON.stringify({ start, log, errs: errs.slice(0, 8) }));
  await b.close();
})();
