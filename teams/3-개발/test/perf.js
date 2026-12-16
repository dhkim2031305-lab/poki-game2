// 렉 측정 (사용자 2026-12-14 "게임 렉 걸리는 거 해결"): 1대1 N초 — fps·하위 1%·가장 긴 프레임·게임 코드 CPU·새 텍스처·그림 메모리·멈칫 순간(인트로 포함) · PROF=<파일>이면 CPU 프로파일 · Q='?q=high' 주소 · SRCDIR=/v72/ 처럼 스크래치 폴더의 JS로 바꿔 끼워 전후 비교
// 사용: node perf.js <main|cur|pv> <나라> <초> <CPU배율>
// 렉 측정: node perf.js <main|pv> <나라> <초> <CPU배율> [폰]
const { chromium, devices } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'), path = require('path');
const [mode = 'main', key = 'korea', secs = '60', thr = '4', phone] = process.argv.slice(2);
const S = '/tmp/claude-0/-home-user-poki-game2/672722ad-b513-5ce7-87db-ee4ceee0e9ed/scratchpad';
const PV = '/home/user/poki-game2/dist/pv-steam-' + ({ korea: 1, usa: 1 }[key] || 1);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext(phone ? { ...devices['Pixel 7'], isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  if (mode === 'main') await p.route(/\/web\/(game|data|render3d|i18n|ui)\.js$/, r => { const n = r.request().url().match(/(game|data|render3d|i18n|ui)\.js$/)[1]; r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(S + (process.env.SRCDIR || '/head/') + n + '.js', 'utf8') }); });
  if (mode === 'pv') await p.route(/^http:\/\/pv\.local\//, r => { const u = new URL(r.request().url()); let f = path.join(PV, decodeURIComponent(u.pathname)); if (u.pathname === '/') f = path.join(PV, 'index.html');
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith('.html') ? 'text/html' : f.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' }); });
  // 프레임 시간: rAF 콜백 실행 시간(CPU) + 프레임 사이 간격(벽시계)
  await p.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__pf = { cpu: [], gap: [], last: 0, ev: [] };
    window.requestAnimationFrame = cb => raf(t => { const s = performance.now(); if (window.__pf.last) window.__pf.gap.push(s - window.__pf.last); window.__pf.last = s; const tx = window.R3D?.info?.().tex; cb(t); const d = performance.now() - s; window.__pf.cpu.push(d); if (d > 50 && window.R3D) { const i = R3D.info(); window.__pf.ev2 = window.__pf.ev2 || []; window.__pf.ev2.push({ at: Math.round(s), ph: (window.G?.scene || '') + '/' + (window.G?.run?.phase || ''), ms: Math.round(d), dtex: i.tex - tx, calls: i.calls, skill: (window.G?.fighters || []).map(f => f.heroSkill?.source?.id || f.cast?.k || '').join('/') }); } }); });
  const t0 = Date.now();
  await p.goto(mode === 'pv' ? 'http://pv.local/' : (process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1' + (process.env.Q || ''));
  for (let i = 0; i < 400; i++) { if (await p.evaluate(() => window.G && G.scene === 'title').catch(() => false)) break; await p.waitForTimeout(250); }
  const loadTitle = (Date.now() - t0) / 1000;
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr });
  if (phone) await p.tap('canvas', { position: { x: 200, y: 200 } }).catch(() => {}); else await p.mouse.click(640, 400);
  await p.waitForTimeout(600);
  for (let i = 0; i < 20 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key);
  await p.evaluate(() => { window.__pf.ev2 = []; window.__pf.tEnter = performance.now(); }); const t1 = Date.now(); await p.keyboard.press('Enter');
  for (let i = 0; i < 600; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  const loadFight = (Date.now() - t1) / 1000;
  await p.evaluate(() => { window.__pf.tFight = performance.now() - window.__pf.tEnter; for (const f of G.fighters) f.hp = f.maxHp = 1e6; window.__pf.cpu = []; window.__pf.gap = []; window.__pf.last = 0;
    window.__pf.tex0 = R3D.info().tex; window.__pf.mark = setInterval(() => { const i = R3D.info(); window.__pf.ev.push({ t: performance.now(), tex: i.tex, calls: i.calls, tris: i.tris, skill: !!(G.fighters || []).some(f => f.heroSkill || f.cast) }); G.run.idleT = 0; G.hero.skillsLeft[1] = G.hero.skillsLeft[2] = 9; }, 250); });
  await p.mouse.move(800, 300);
  if (process.env.PROF) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  const end = Date.now() + +secs * 1000; let n = 0;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  while (Date.now() < end) {   // 움직이고 치고 쏘고 스킬 (사람처럼)
    const k = keys[n % 4]; await p.keyboard.down(k); await p.waitForTimeout(400); await p.keyboard.up(k);
    await p.keyboard.press(n % 3 ? 'KeyJ' : 'KeyK');
    if (n % 6 === 2) { await p.mouse.move(500 + (n * 37) % 400, 250 + (n * 53) % 250); await p.keyboard.press('KeyL'); }
    if (n % 6 === 5) await p.keyboard.press('Semicolon');
    n++;
  }
  if (process.env.PROF) { const { profile } = await cdp.send('Profiler.stop'); fs.writeFileSync(process.env.PROF, JSON.stringify(profile)); }
  const r = await p.evaluate(() => { clearInterval(window.__pf.mark); const g = window.__pf.gap.slice().sort((a, b) => a - b), c = window.__pf.cpu.slice().sort((a, b) => a - b);
    const avgGap = g.reduce((a, b) => a + b, 0) / g.length, p99 = g[Math.floor(g.length * .99)], low1 = 1000 / p99;
    const longs = window.__pf.gap.map((v, i) => [v, i]).filter(([v]) => v > 100).length;
    let mem = 0; for (const im of Object.values(UI.img)) if (im && im.naturalWidth) mem += im.naturalWidth * im.naturalHeight * 4;
    const ev = window.__pf.ev, texRise = ev.length ? ev[ev.length - 1].tex - window.__pf.tex0 : 0;
    return { frames: g.length, fps: +(1000 / avgGap).toFixed(1), low1: +low1.toFixed(1), maxMs: Math.round(g[g.length - 1]), over100: longs,
      cpuAvg: +(c.reduce((a, b) => a + b, 0) / c.length).toFixed(1), cpuP99: +c[Math.floor(c.length * .99)].toFixed(1), cpuMax: Math.round(c[c.length - 1]),
      tex0: window.__pf.tex0, texEnd: ev.length ? ev[ev.length - 1].tex : null, texRise, calls: Math.max(...ev.map(e => e.calls)), tris: Math.max(...ev.map(e => e.tris)),
      imgMB: Math.round(mem / 1048576), byDir: (() => { const m = {}; for (const [k, im] of Object.entries(UI.img)) if (im && im.naturalWidth) { const d = k.split('/').slice(0, k.startsWith('skill/') ? 2 : 1).join('/'); m[d] = (m[d] || 0) + im.naturalWidth * im.naturalHeight * 4 / 1048576; } return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, Math.round(v)]).sort((a, b) => b[1] - a[1]).slice(0, 10)); })(), top: Object.entries(UI.img).filter(([k, i]) => i && i.naturalWidth).map(([k, i]) => [k, i.naturalWidth + 'x' + i.naturalHeight, Math.round(i.naturalWidth * i.naturalHeight * 4 / 1048576)]).sort((a, b) => b[2] - a[2]).slice(0, 8), spikes: (window.__pf.ev2 || []).slice(0, 14).map(e => ({ ...e, at: e.at - window.__pf.tEnter })), spikeN: (window.__pf.ev2 || []).length, tFight: Math.round(window.__pf.tFight), imgs: Object.values(UI.img).filter(i => i && i.naturalWidth).length, low: R3D.info().low };
  });
  console.log(JSON.stringify({ mode, key, thr: +thr, phone: !!phone, loadTitle, loadFight, ...r, errs: errs.slice(0, 2) }));
  await b.close();
})();
