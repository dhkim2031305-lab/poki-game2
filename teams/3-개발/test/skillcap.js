// 스킬 연출 시간별 캡처 (스킬 4차 2026-12-16): 녹화 모드(?rec=1)로 한 프레임씩 넘기며 멈춘 AI에게 스킬을 쓰고, 일정 간격으로 화면을 잘라 저장해요. 총 피해·오류도 같이 재요.
// 사용: G2=http://localhost:8082 OUT=<폴더> node skillcap.js france-2 greece-1 ...
//   환경: GAP=상대까지 거리(기본 240) · EVERY=몇 프레임마다 찍을지(기본 4 = 0.133초) · N=장 수(기본 24) · FLAT=1 평평한 맵 · DIR=조준 방향(도, 기본 0 = 오른쪽) · MISS=1 상대 없는 쪽으로 쏘기 · FOES=상대 수(기본 1 — 2·3이면 상대를 복사해 근처에 더 세워요: 튕기기·여러 명 맞는 그림 확인용, 시험에서만) · FULL=1 화면 전체(1280×720)로 저장
//   Q=주소 뒤에 붙일 것(예: '&hit3=0' 타격 3초 끄기 · '&obst=1' 스킬 장애물 켜기, v88)
//   결과: OUT/<id>/00.png … (가운데 640×400) + 표준 출력 JSON { id: { foe, total, hits, cap, errs } }
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ids = process.argv.slice(2), OUT = process.env.OUT || '.', GAP = +(process.env.GAP || 240), EVERY = +(process.env.EVERY || 4), N = +(process.env.N || 24);
const DIR = +(process.env.DIR || 0) * Math.PI / 180, MISS = process.env.MISS === '1', FOES = +(process.env.FOES || 1);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {};
  for (const id of ids) {
    const [key, n] = id.split('-'), dir = path.join(OUT, id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const errs = []; p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&rec=1&video=0' + (process.env.FLAT === '1' ? '&flat=1' : '') + (process.env.Q || ''), { timeout: 180000 });
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    for (let i = 0; i < 400; i++) { const ph = await p.evaluate(() => { G.rec.step(1 / 30); return G.run?.phase; }); if (ph === 'fight') break; }
    const setup = await p.evaluate(([gap, a0, miss, foes]) => {
      G.dbgFreezeAi = true; DATA.DUEL.zone = null;
      const h = G.hero, a = G.fighters[1], mx = (h.x + a.x) / 2, my = (h.y + a.y) / 2;
      for (const f of G.fighters) { f.hp = f.maxHp = f.max = 1e6; f.react = null; f.inv = 0; }
      h.x = mx - Math.cos(a0) * gap / 2; h.y = my - Math.sin(a0) * gap / 2; a.x = mx + Math.cos(a0) * gap / 2; a.y = my + Math.sin(a0) * gap / 2;
      if (miss) { a.x = mx - Math.cos(a0) * gap * 1.2; a.y = my - Math.sin(a0) * gap / 2 + 150; }   // 상대를 뒤쪽으로 치워요
      for (let i = 1; i < foes; i++) {   // 상대 복사본 (시험용): 첫째는 위쪽 뒤, 둘째는 아래쪽
        const c = Object.assign(Object.create(Object.getPrototypeOf(a)), a, { statuses: Object.create(null), cmd: { ...a.cmd }, dir: { ...a.dir }, observations: [], itemCards: Object.create(null) });
        c.x = a.x + (i === 1 ? 110 : 30); c.y = a.y + (i === 1 ? -70 : 100); G.fighters.push(c);
      }
      h.dir = { x: Math.cos(a0), y: Math.sin(a0) }; h.skillsLeft[1] = h.skillsLeft[2] = 9; G.run.idleT = 0;
      return { foe: a.country.key, F: +h.st.F.toFixed(3), tx: mx + Math.cos(a0) * gap / 2, ty: my + Math.sin(a0) * gap / 2 };
    }, [GAP, DIR, MISS, FOES]);
    for (let i = 0; i < 300; i++) { const ok = await p.evaluate(() => { G.rec.step(1 / 30); return G.rec.ready(); }); if (ok && i > 30) break; await p.waitForTimeout(20); }
    await p.evaluate(([nn, tx, ty]) => { G.dbgSkillLog = []; G.rec.skill(nn, tx, ty); }, [+n, setup.tx, setup.ty]);
    for (let f = 0; f < N; f++) {
      const c = await p.evaluate(([every, tx, ty]) => { for (let i = 0; i < every; i++) G.rec.step(1 / 30);
        const h = G.hero, U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect();
        const v = G.dbgField((h.x + tx) / 2, (h.y + ty) / 2, h.platLift || 0); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; }, [EVERY, setup.tx, setup.ty]);
      const clip = { x: Math.round(Math.min(Math.max(0, c.x - 320), 640)), y: Math.round(Math.min(Math.max(0, c.y - 250), 320)), width: 640, height: 400 };
      await p.screenshot({ path: path.join(dir, String(f).padStart(2, '0') + '.png'), ...(process.env.FULL === '1' ? {} : { clip }) });
    }
    const r = await p.evaluate(() => { for (let i = 0; i < 120; i++) G.rec.step(1 / 30); const l = G.dbgSkillLog.filter(x => x[2] === 'hero'); return { total: Math.round(l.reduce((s, x) => s + x[1], 0) * 10) / 10, hits: l.length }; });
    out[id] = { foe: setup.foe, ...r, cap: Math.round(30 * setup.F * 10) / 10, errs: [...new Set(errs)].slice(0, 3) };
    await p.close();
  }
  console.log(JSON.stringify(out));
  await b.close();
})();
