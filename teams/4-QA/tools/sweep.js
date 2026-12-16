// QA 버그·깨짐·부자연스러움 훑기 (2026-12-16 사용자 "버그·렉·깨짐·부자연스러움 확인해서 보완"):
//   나라마다 내 장수도 AI로 돌려 1대1을 N초 싸우게 하고, 매 프레임 이상한 값을 잡아요.
//   잡는 것: 에러·404 · 그림 못 불러옴(UI.img naturalWidth 0) · NaN 위치 · 체력 음수/최대 초과 · 맵 밖 · 장수 순간이동(한 프레임에 160 넘게) ·
//            화면 위 장수 자리 튐(한 프레임에 화면 15% 넘게, 카메라 튐) · 장수가 화면 밖 · 프레임 0.1초 넘게 멈춤
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/sweep.js <캡처폴더> <초=25> [나라...]
const { chromium } = require('playwright');
const [OUT, SECS = '25', ...KEYS] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const keys = KEYS.length ? KEYS : await (async () => { const p = await b.newPage(); await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.DATA); const k = await p.evaluate(() => DATA.COUNTRIES.map(c => c.key)); await p.close(); return k; })();
  const all = {};
  for (const key of keys) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [], bad = [];
    p.on('pageerror', e => errs.push('pageerror ' + e.message.slice(0, 120)));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console ' + m.text().slice(0, 120)); });
    p.on('response', r => { if (r.status() >= 400 && r.url().includes('localhost:8080')) bad.push(r.status() + ' ' + r.url().replace('http://localhost:8080', '')); });
    await p.goto('http://localhost:8080/web/');
    await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
    await p.evaluate(() => { G.scene = 'select'; });
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 300; i++) { const sc = await p.evaluate(() => G.scene); if (sc === 'play' && await p.evaluate(() => G.run.phase === 'fight')) break; if (sc === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    await p.evaluate(() => { G.fighters[0].ctrl = 'ai'; });
    const res = await p.evaluate(async (secs) => {
      const out = { nan: [], hp: [], outside: [], teleport: [], screenJump: [], offscreen: 0, hitch: [], frames: 0, maxFrameMs: 0, rounds: 0 };
      const U = () => Math.min(innerWidth / 844, innerHeight / 390);
      let prev = null, prevT = performance.now(), prevScr = null, lastRound = G.run.round;
      const t0 = performance.now();
      while (performance.now() - t0 < secs * 1000) {
        await new Promise(r => requestAnimationFrame(r));
        const now = performance.now(), dt = now - prevT; prevT = now; out.frames++;
        if (dt > out.maxFrameMs) out.maxFrameMs = Math.round(dt);
        if (dt > 100 && out.hitch.length < 8) out.hitch.push([+((now - t0) / 1000).toFixed(1), Math.round(dt), G.run.phase]);
        if (G.scene !== 'play') break;
        if (G.run.round !== lastRound) { lastRound = G.run.round; out.rounds++; prev = null; prevScr = null; continue; }
        const phase = G.run.phase, f = DATA.DUEL_FIELD || {}, fl = f.floor || { x0: 0, y0: 0, x1: f.W || 1e9, y1: f.H || 1e9 };
        const cur = G.fighters.map(h => ({ x: h.x, y: h.y, hp: h.hp, max: h.maxHp ?? h.max, dead: h.dead, lvl: h.level || 0 }));
        cur.forEach((h, i) => {
          const tag = (i ? 'ai' : 'me') + '@' + ((now - t0) / 1000).toFixed(1);
          if (!isFinite(h.x) || !isFinite(h.y)) out.nan.length < 5 && out.nan.push(tag);
          if (h.hp < 0 || (h.max && h.hp > h.max + 0.5)) out.hp.length < 5 && out.hp.push(tag + ' hp ' + Math.round(h.hp) + '/' + Math.round(h.max));
          if (!h.dead && (h.x < fl.x0 - 40 || h.x > fl.x1 + 40 || h.y < fl.y0 - 60 || h.y > fl.y1 + 40)) out.outside.length < 5 && out.outside.push(tag + ' ' + Math.round(h.x) + ',' + Math.round(h.y));
          if (prev && prev[i] && phase === 'fight' && !h.dead) { const d = Math.hypot(h.x - prev[i].x, h.y - prev[i].y); if (d > 160) out.teleport.length < 6 && out.teleport.push(tag + ' ' + Math.round(d)); }
        });
        if (phase === 'fight' && G.dbgField) {
          const me = G.fighters[0], v = G.dbgField(me.x, me.y), sx = v.x * U(), sy = v.y * U();
          if (sx < 0 || sx > innerWidth || sy < 0 || sy > innerHeight) out.offscreen++;
          if (prevScr) { const d = Math.hypot(sx - prevScr.x, sy - prevScr.y); if (d > innerWidth * 0.15) out.screenJump.length < 6 && out.screenJump.push(((now - t0) / 1000).toFixed(1) + 's ' + Math.round(d) + 'px'); }
          prevScr = { x: sx, y: sy };
        } else prevScr = null;
        prev = cur;
      }
      const imgs = Object.entries((window.UI && UI.img) || {}).filter(([k, im]) => im && im.complete && im.naturalWidth === 0).map(([k]) => k).slice(0, 10);
      out.brokenImg = imgs; out.fps = Math.round(out.frames / secs); out.scene = G.scene;
      return out;
    }, +SECS);
    if (OUT) await p.screenshot({ path: `${OUT}/sweep-${key}.png` });
    res.errs = errs.slice(0, 6); res.http = [...new Set(bad)].slice(0, 6);
    const flags = ['nan', 'hp', 'outside', 'teleport', 'screenJump', 'errs', 'http', 'brokenImg'].filter(k => res[k].length).concat(res.offscreen > 5 ? ['offscreen'] : []);
    all[key] = res;
    console.log(`${flags.length ? '⚠' : '✅'} ${key} fps≈${res.fps} 최장 ${res.maxFrameMs}ms 라운드+${res.rounds} ${flags.map(k => k + ':' + JSON.stringify(res[k])).join(' ')}`);
    await p.close();
  }
  if (OUT) require('fs').writeFileSync(`${OUT}/sweep.json`, JSON.stringify(all, null, 1));
  await b.close();
})();
