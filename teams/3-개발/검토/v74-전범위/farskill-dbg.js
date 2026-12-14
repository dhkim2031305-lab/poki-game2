// 스킬 전범위 (사용자 2026-12-14 "상대는 전범위로 쓰는데 왜 나는 못 써"): 900·2000 떨어진 상대를 커서로 클릭해 스킬 1·2 → 피해·화면 안 여부 (기본 = 작업 트리 코드, HEADSRC=1이면 scratchpad head/*.js, 평평한 맵)
// 사용: node farskill.js <나라,나라,…> [거리들=900,2000]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs = require('fs'); process.chdir('/home/user/poki-game2/teams/3-개발/test');
const OUT = process.env.OUT; const S = '/tmp/claude-0/-home-user-poki-game2/672722ad-b513-5ce7-87db-ee4ceee0e9ed/scratchpad';
const KEYS = (process.argv[2] || 'usa').split(','), DISTS = (process.argv[3] || '900,2000').split(',').map(Number);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {};
  for (const key of KEYS) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    if (process.env.HEADSRC) await p.route(/\/web\/(game|data|render3d|i18n|ui)\.js$/, r => { const n = r.request().url().match(/(game|data|render3d|i18n|ui)\.js$/)[1]; r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(S + '/dbg/' + n + '.js', 'utf8') }); });
    await p.goto('http://localhost:8080/web/?flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.evaluate(() => { DATA.DUEL.zone = null; });
    await p.mouse.click(640, 400); await p.waitForTimeout(500);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    const r = {};
    for (const d of DISTS) for (const n of [1, 2]) {
      await p.evaluate(d => { G.dbgFreezeAi = true; G.run.idleT = 0; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1]; for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.level = 0; f.high = false; f.platLift = 0; f.react = null; }
        h.x = F.x0 + 200; h.y = (F.y0 + F.y1) / 2; a.x = Math.min(F.x1 - 60, h.x + d); a.y = h.y; h.skillsLeft[1] = h.skillsLeft[2] = 9; h.inv = 0; a.inv = 0; G.__hp0 = a.hp; }, d);
      await p.waitForTimeout(1200);
      const sc = await p.evaluate(() => { const a = G.fighters[1], v = G.dbgField(a.x, a.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); const x = bb.left + v.x * U, y = bb.top + v.y * U; return { x, y, on: x > 0 && x < innerWidth && y > 0 && y < innerHeight }; });
      await p.mouse.move(Math.max(1, Math.min(1279, sc.x)), Math.max(1, Math.min(719, sc.y))); await p.waitForTimeout(120);
      await p.keyboard.press(n === 1 ? 'KeyL' : 'Semicolon'); await p.waitForTimeout(+(process.env.WAIT || 3500));
      const res = await p.evaluate(() => { const a = G.fighters[1], hs = G.hero.heroSkill; return JSON.stringify({ st: window.__st, up: (window.__up||[]).filter((x, i) => i % 8 === 0), sw: window.__sw, dmg: Math.round(G.__hp0 - a.hp), hero: [Math.round(G.hero.x), Math.round(G.hero.y)], foe: [Math.round(a.x), Math.round(a.y)], hs: hs && { tx: Math.round(hs.tx), ty: Math.round(hs.ty), ex: Math.round(hs.effectX), ey: Math.round(hs.effectY), a: +hs.a.toFixed(2) }, bat: !!G.hero.skillBattery }); });
      const ty = await p.evaluate(n => { const c = G.hero.country, sk = n === 1 ? c.skill : c.skill2; return sk.type + (sk.mod?.k ? ':' + sk.mod.k : ''); }, n);
      r[d + '-' + n] = { dmg: res, onScreen: sc.on, type: ty };
    }
    out[key] = r; console.log(key, JSON.stringify(r), errs.slice(0, 1).join(''));
    await p.close();
  }
  fs.writeFileSync((OUT || S) + '/farskill-' + KEYS[0] + '.json', JSON.stringify(out));
  await b.close();
})();
