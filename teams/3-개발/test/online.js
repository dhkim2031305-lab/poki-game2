// EDD2-18 온라인 1단계: 브라우저 두 개로 친구 방(4자리) · 빠른 대전 연결과 장수 확정 공개를 시험해요 (포키 Netlib 실제 서버)
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || '.';
async function open(b) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(500);
  await p.evaluate(() => { G.scene = 'mode'; }); await p.waitForTimeout(200);
  return p;
}
const act = (p, id) => p.evaluate(i => G.dbgAction(i), id);
const scene = p => p.evaluate(() => ({ s: G.scene, st: G.online?.state, pin: G.online?.pin, err: G.online?.err, me: G.online?.me?.pick, them: G.online?.them?.pick, ping: G.online?.ping }));
async function waitFor(p, fn, ms) { const t = Date.now(); while (Date.now() - t < ms) { const s = await scene(p); if (fn(s)) return s; await p.waitForTimeout(250); } return scene(p); }
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const out = {};
  // 친구 방
  const A = await open(b), B = await open(b);
  await act(A, 'mode:human'); await act(A, 'online:host');
  const a1 = await waitFor(A, s => s.pin && s.st === 'hosting', 20000); out.host = a1;
  await A.screenshot({ path: SHOTS + '/online-host.png' });
  await act(B, 'mode:human'); await act(B, 'online:joinPad');
  for (const d of a1.pin || '') await act(B, 'pad:' + d);
  await B.screenshot({ path: SHOTS + '/online-pad.png' });
  const t0 = Date.now(); await act(B, 'pad:ok');
  out.joinA = await waitFor(A, s => s.s === 'select', 25000); out.joinB = await waitFor(B, s => s.s === 'select', 5000); out.connectMs = Date.now() - t0;
  await A.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await act(A, 'confirm');
  out.afterA = await waitFor(A, s => s.s === 'onlineReady', 3000);
  await B.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'japan'); }); await act(B, 'confirm');
  out.readyA = await waitFor(A, s => s.them && s.ping != null, 8000); out.readyB = await waitFor(B, s => s.them && s.ping != null, 8000);
  await A.screenshot({ path: SHOTS + '/online-ready.png' });
  await act(B, 'online:cancel'); out.leftA = await waitFor(A, s => s.st === 'error', 15000);
  out.errs = [...A.errs, ...B.errs].slice(0, 3); await A.close(); await B.close();
  // 빠른 대전
  const C = await open(b), D = await open(b);
  await act(C, 'mode:human'); await act(C, 'online:quick'); await C.waitForTimeout(3000);
  await act(D, 'mode:human'); await act(D, 'online:quick');
  out.quickC = await waitFor(C, s => s.s === 'select', 25000); out.quickD = await waitFor(D, s => s.s === 'select', 5000);
  out.errs2 = [...C.errs, ...D.errs].slice(0, 3);
  console.log(JSON.stringify(out, null, 0)); await b.close();
})();
