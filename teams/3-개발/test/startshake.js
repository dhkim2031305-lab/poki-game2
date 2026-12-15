// 라운드 시작 화면 떨림 (사용자 신고 2026-12-15 "게임 시작할때 왜이렇게 화면에서 지진이나"): 고르기 확정 뒤 인트로~싸움 첫 몇 초 동안 프레임마다 카메라·흔들림 값을 적어요
// 사용: node startshake.js [나라=korea] [캡처폴더]
const { chromium } = require('playwright');
const key = process.argv[2] || 'korea', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k);
    window.__log = []; const tick = () => { try { const c = G.cam, r = G.run; if (G.scene === 'play' && c) __log.push([Math.round(performance.now()), r.phase, +(r.roundT || 0).toFixed(2), +c.x.toFixed(1), +c.y.toFixed(1), +c.zoom.toFixed(3), +(c.lift || 0).toFixed(1), +(G.shake || 0).toFixed(2), c.auto ? 1 : 0, +(c.shiftX || 0).toFixed(1), +(c.shiftY || 0).toFixed(1)]); } catch {} requestAnimationFrame(tick); }; tick(); }, key);
  await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(100); }
  await p.mouse.move(640, 360);
  for (let i = 0; i < 14; i++) { await p.waitForTimeout(700); if (SHOTS) await p.screenshot({ path: `${SHOTS}/start-${key}-${String(i).padStart(2, '0')}.png` }); }
  const log = await p.evaluate(() => __log);
  // 프레임 사이 변화: 방향이 뒤집히는 횟수(떨림)·가장 큰 한 프레임 이동
  const stat = (idx) => { let flips = 0, max = 0, prev = 0; for (let i = 1; i < log.length; i++) { const d = log[i][idx] - log[i - 1][idx]; if (Math.abs(d) > max) max = Math.abs(d); if (Math.abs(d) > .5 && Math.abs(prev) > .5 && Math.sign(d) !== Math.sign(prev)) flips++; if (Math.abs(d) > .5) prev = d; } return { flips, max: +max.toFixed(2) }; };
  const phases = {}; for (const l of log) phases[l[1]] = (phases[l[1]] || 0) + 1;
  const bad = stat(3).flips + stat(4).flips; console.log(JSON.stringify({ key, frames: log.length, phases, x: stat(3), y: stat(4), zoom: stat(5), lift: stat(6), shakeMax: Math.max(...log.map(l => l[7])), shiftX: stat(9), shiftY: stat(10), errs: errs.slice(0, 2) }));
  console.log(bad <= 12 && !errs.length ? 'PASS' : 'FAIL');   // 0.5 넘는 방향 뒤집힘: 고치기 전 한국 228번 · 진짜 움직임(돌진·넉백)으로는 몇 번뿐
  require('fs').writeFileSync((SHOTS || require('os').tmpdir()) + `/start-${key}.json`, JSON.stringify(log));
  await b.close();
})();
