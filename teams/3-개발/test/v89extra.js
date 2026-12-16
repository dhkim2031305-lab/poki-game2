// v89 추가 확인: ?fps=1 점검 표시 · 스토리(오프닝 영상) 꺼짐 · 상징물 반투명(프랑스 에펠탑 밑에 장수)
// 사용: node v89extra.js [캡처폴더=.]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.', BASE = (process.env.G2 || 'http://localhost:8080') + '/web/';
async function play(b, q, key, mapKey = key, size = 1) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(BASE + q);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(([k, n]) => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); if (n > 1) { G.setup.size = n; G.setup.style = 'sim'; } }, [key, size]);
  p.selShot = await p.screenshot();
  p.storyHit = await p.evaluate(() => JSON.stringify(UI.hits || G.hits || '').includes('video:story'));
  await p.keyboard.press('Enter');
  p.video = false;
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.OpeningVideo && OpeningVideo.active)) p.video = true; if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(m => { if (G.scene !== 'map') return false; G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === m); return true; }, mapKey)) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  return p;
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const chk = {}, out = {};
  const pj = await play(b, '?fps=1', 'japan');   // 일본 = 시험용 오프닝 영상이 있는 나라
  await pj.waitForTimeout(1500);
  out.fps = await pj.evaluate(() => [...document.querySelectorAll('div')].map(d => d.textContent).find(t => /^fps /.test(t)) || null);
  chk.fps = !!out.fps && /판 시작 3초 최대 \d+ms/.test(out.fps);
  chk.noVideo = !pj.video; chk.noStoryBtn = !pj.storyHit;
  require('fs').writeFileSync(`${SHOTS}/v89-select-japan.png`, pj.selShot);
  await pj.screenshot({ path: `${SHOTS}/v89-fps.png`, clip: { x: 0, y: 0, width: 520, height: 80 } });
  const pn = await play(b, '', 'korea'); out.noFps = await pn.evaluate(() => !![...document.querySelectorAll('div')].find(d => /^fps /.test(d.textContent))); chk.noFpsDefault = !out.noFps;
  const pf = await play(b, '', 'france');
  out.fade = await pf.evaluate(async () => {
    G.dbgFreezeAi = true; const h = G.hero, L = DATA.DUEL.landmark, R = window.R3D, o = R.landmarkOcclude; let calls = 0, hits = 0;
    R.landmarkOcclude = (...a) => { calls++; const r = o(...a); hits += r || 0; return r; };
    const info = R.landmark3dInfo?.();
    if (L) { h.x = (L.x0 + L.x1) / 2; h.y = (L.y0 + L.y1) / 2 + 20; }
    await new Promise(r => setTimeout(r, 2000));
    return { info, calls, hits, at: [h.x | 0, h.y | 0] };
  }).catch(e => ({ err: String(e) }));
  chk.fadeRuns = out.fade.calls > 0;
  // 팀전(2대2) 프랑스 맵: 땅바닥을 훑으며 에펠탑 다리·격자가 장수를 가리면 반투명이 켜지는지
  const pt = await play(b, '', 'france', 'france', 2);
  out.fadeTeam = await pt.evaluate(async () => {
    G.dbgFreezeAi = true; const h = G.hero, R = window.R3D, o = R.landmarkOcclude, F = DATA.DUEL_FIELD?.floor || { x0: 0, y0: 0, x1: 2750, y1: 1550 }; let calls = 0, hits = 0, first = null;
    R.landmarkOcclude = (...a) => { calls++; const r = o(...a); if (r && !first) first = [h.x | 0, h.y | 0]; hits += r || 0; return r; };
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { h.x = F.x0 + (F.x1 - F.x0) * (i + .5) / 6; h.y = F.y0 + (F.y1 - F.y0) * (j + .5) / 4; await new Promise(r => setTimeout(r, 250)); }
    return { calls, hits, first, info: R.landmark3dInfo?.() };
  }).catch(e => ({ err: String(e) }));
  chk.fadeTeam = out.fadeTeam.hits > 0;
  if (out.fadeTeam.first) { await pt.evaluate(([x, y]) => { G.hero.x = x; G.hero.y = y; }, out.fadeTeam.first); await pt.waitForTimeout(1200); await pt.screenshot({ path: `${SHOTS}/v89-france-team-fade.png` }); }
  pf.errs.push(...pt.errs);
  await pf.screenshot({ path: `${SHOTS}/v89-france-fade.png` });
  chk.errs = ![pj, pn, pf].some(p => p.errs.length); out.errs = [pj, pn, pf].flatMap(p => p.errs).slice(0, 3);
  const ok = Object.values(chk).every(Boolean);
  console.log(JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), ...out }));
  console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
