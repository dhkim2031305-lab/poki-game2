// 30곳 라운드 시작 넓은 화면 (사용자 2026-12-14 미국 맵 다섯가지 ①): 맵 밖 검은 빈칸 비율·위 HUD 띠에 상징물이 걸리는지 보려고 찍어요
// 사용: node camall.js <캡처폴더> [나라,나라,...]   — 결과: 나라별 검은 비율(맵 밖 배경색 픽셀 %), 모음 jpg는 따로 만들어요
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p0 = await b.newPage(); await p0.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p0.evaluate(() => window.DATA && DATA.COUNTRIES)) break; await p0.waitForTimeout(200); }
  const KEYS = process.argv[3] ? process.argv[3].split(',') : await p0.evaluate(() => DATA.COUNTRIES.map(c => c.key)); await p0.close();
  const out = [];
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(500);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    let shot = null;
    for (let i = 0; i < 300; i++) {
      const s = await p.evaluate(() => ({ scene: G.scene, phase: G.run?.phase, z: G.cam?.zoom }));
      if (s.scene === 'map') await p.keyboard.press('Enter');
      if (s.scene === 'play') { await p.waitForTimeout(1500); shot = `${SHOTS}/cam-${key}.png`; await p.screenshot({ path: shot }); break; }
      await p.waitForTimeout(120);
    }
    // 맵 밖 배경(아주 어두운 단색) 픽셀 비율
    const dark = shot ? await p.evaluate(async () => { const c = document.querySelector('canvas'); const w = 160, h = 90; const o = new OffscreenCanvas(w, h), x = o.getContext('2d');
      const bmp = await createImageBitmap(c); x.drawImage(bmp, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let n = 0, rows = new Array(h).fill(0);
      for (let i = 0; i < w * h; i++) { const r = d[i * 4], g = d[i * 4 + 1], bl = d[i * 4 + 2]; if (r < 22 && g < 22 && bl < 28) { n++; rows[Math.floor(i / w)]++; } }
      return { pct: Math.round(n / (w * h) * 100), bottomRows: rows.slice(-20).filter(v => v > w * .9).length, topRows: rows.slice(0, 20).filter(v => v > w * .9).length }; }).catch(e => ({ err: String(e) })) : null;
    const cam = await p.evaluate(() => ({ zoom: +(G.cam.zoom || 0).toFixed(2), phase: G.run?.phase, map: G.run?.map?.key }));
    out.push({ key, ...cam, dark, errs: errs.slice(0, 2) }); console.log(JSON.stringify(out[out.length - 1]));
    await p.close();
  }
  await b.close();
})();
