// 장수 고르기 화면 캡처 (QA B2-015: 오른쪽 칸 설명 줄바꿈 · 568×320 전체 화면 버튼 겹침)
// 사용: G2=http://localhost:8095 node selshot.js <캡처폴더> [나라=lithuania] [접두=v90]
const { chromium } = require('playwright');
const [OUT = '.', KEY = 'lithuania', PRE = 'v90'] = process.argv.slice(2), BASE = (process.env.G2 || 'http://localhost:8080') + '/web/?flat=1';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const res = {};
  for (const [w, h] of [[1280, 720], [568, 320]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(BASE);
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(w / 2, h * .55); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, KEY); await p.waitForTimeout(500);
    res[w] = await p.evaluate(() => { const fs = document.getElementById('fullscreen-controls'), r = fs && !fs.hidden ? fs.getBoundingClientRect() : null; return { fs: r && [r.left, r.top, r.right, r.bottom].map(Math.round), sel: G.dbgSelBox?.() }; });
    res[w].errs = errs.length;
    await p.screenshot({ path: `${OUT}/${PRE}-select-${KEY}-${w}.png` });
    await p.close();
  }
  console.log(JSON.stringify(res));
  await b.close();
})();
