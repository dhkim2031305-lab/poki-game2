// 옥상 싸움 — 팀전 (맵-기준 6-5, 사용자 2026-12-15 "2대2나 3대3은 옥상에서 시작으로"): 모두 꼭대기 판에서 시작하고, 떨어질 수 있고, 원은 옥상 전체를 덮고 켜지는지
// 사용: node roofteam.js <인원 2|3> <sim|alt> [캡처폴더]
const { chromium } = require('playwright');
const [size = '2', style = 'sim', SHOTS = '.'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.evaluate(([n, st]) => { G.setup.size = +n; G.setup.style = st; }, [size, style]);
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  let first = null;
  for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene === 'play' && G.fighters?.length ? { phase: G.run.phase, f: G.fighters.map(f => [f.team, Math.round(f.x), Math.round(f.y), f.level]) } : null);
    if (s && !first) first = s.f; if (s?.phase === 'fight') break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(100); }
  const info = await p.evaluate(() => { const R = G.dbgRoof(); G.dbgFreezeAi = true; G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; }, 100);
    const r = G.run, keep = r.roundT; r.roundT = DATA.DUEL.zone.start; const z0 = G.dbgZoneC(); r.roundT = keep;
    return { map: r.map.key, size: r.size, style: r.style, R: R && { k: R.k, solo: R.solo, x0: R.x0, y0: R.y0, x1: R.x1, y1: R.y1, cx: R.cx, w: Math.round(R.w), h: Math.round(R.h) }, top: G.dbgTop(R.cx, R.cy),
      z0: Math.round(z0.r), far: Math.round(Math.hypot(R.w, R.h) / 2), zc: [Math.round(z0.x - R.cx), Math.round(z0.y - R.cy)], structures: G.structures.length, roofCam: !!G.dbgRoofCam() }; });
  await p.waitForTimeout(800); await p.screenshot({ path: `${SHOTS}/roofteam-${size}${style}.png` });
  const R = info.R, chk = {};
  chk.roof = !!R && !R.solo && R.k === info.top;
  chk.start = first.every(([team, x, y, lvl]) => lvl === R.k && x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1 && (team === 'A' ? x < R.cx : x > R.cx));
  chk.zone = Math.abs(info.z0 - info.far) <= 1 && info.zc.every(v => v === 0);
  chk.keep = !info.roofCam;   // 팀전은 따라가는 카메라 그대로
  // 떨어질 수 있어요: 옥상 왼쪽 밖으로 옮기면 아래층
  const r0 = await p.evaluate(() => { const h = G.hero, R = G.dbgRoof(); h.x = R.x0 - 60; h.y = (R.y0 + R.y1) / 2; h.kb = null; G.__h = h; return G.run.round; });
  let trace = []; for (let i = 0; i < 9; i++) { await p.waitForTimeout(100); trace.push(await p.evaluate(() => { const h = G.__h; return [h.level, Math.round(h.hp), !!h.dead, h.fellOff != null, G.run.round, G.run.phase]; })); }
  const fell = await p.evaluate(() => { const h = G.__h, R = G.dbgRoof(); return { lvl: h.level, k: R.k, x: Math.round(h.x - R.x0) }; });
  const dead = await p.evaluate(() => ({ hp: G.__h.hp, dead: !!G.__h.dead, fell: G.__h.fellOff != null })); fell.trace = trace; fell.round0 = r0;
  fell.dead = dead;
  chk.fall = fell.lvl < fell.k && fell.x < 0 && dead.dead && dead.fell;   // 떨어지면 그 라운드에서 쓰러져요 (사용자 2026-12-16 "떨어지면 지게도")
  chk.errs = !errs.length;
  const ok = Object.values(chk).every(Boolean);
  console.log(JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), ...info, first, fell, errs: errs.slice(0, 2) }));
  console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
