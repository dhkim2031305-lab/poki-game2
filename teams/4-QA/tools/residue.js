// 스킬 잔재 금지 (GDD 1-A 95~96행 · 게임 1 GDD 0-33 공통, 2026-12-17): 30개국 스킬 1·2를 쓰고, 스킬이 끝난 뒤(시전 끝 + 스킬 물체 G.ents·G.skillBodies 0) 0.3초에
// 그 스킬이 만든 효과(G.fx 중 시작 전보다 늘어난 것)가 남아 있지 않은지 · 장수가 원래 모습(돌진·탈것 상태 아님)인지. 캡처는 남은 게 있을 때만.
// 12-17 기준(게임 1 GDD 0-33 · 기획 정정): 판정·소환체·탈것·타격 3초 끝 + 0.2초 안 소멸 그림만 OK
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/residue.js <캡처폴더> [나라...]
const { chromium } = require('playwright');
const [OUT, ...ONLY] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p0 = await b.newPage(); await p0.goto('http://localhost:8080/web/'); await p0.waitForFunction(() => window.DATA);
  const keys = ONLY.length ? ONLY : await p0.evaluate(() => DATA.COUNTRIES.map(c => c.key)); await p0.close();
  const out = []; let bad = 0;
  for (const key of keys) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 100)));
    await p.goto('http://localhost:8080/web/?flat=1' + (process.env.Q || ''));   // Q='&rule033=1' 스팀판 0-33 켬 await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
    await p.evaluate(k => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 300; i++) { const s = await p.evaluate(() => G.scene === 'map' ? 'map' : (G.scene === 'play' && G.run.phase === 'fight' ? 'f' : '')); if (s === 'f') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
    for (const n of [1, 2]) {
      const r = await p.evaluate(async n => {
        const frame = () => new Promise(r => requestAnimationFrame(r)), wait = async ms => { const t = performance.now(); while (performance.now() - t < ms) await frame(); };
        G.dbgFreezeAi = true; const h = G.fighters[0], a = G.fighters[1]; a.hp = a.maxHp = 1e6; h.hp = h.maxHp = 1e6; a.x = h.x + 200; a.y = h.y;
        await wait(1500); const fx0 = G.fx.length, kinds0 = new Set(G.fx.map(e => e.kind));
        h.skillsLeft[n] = 5; G.dbgSkill(0, n, { x: a.x, y: a.y });
        const t0 = performance.now(); let tCastEnd = null, tEnd = null;
        while (performance.now() - t0 < 15000) { await frame(); if (G.run) G.run.idleT = 0;
          const casting = G.dbgCastTail(0).casting || !!(h.dash || h.barrage || h.cast);
          if (!casting && tCastEnd == null) tCastEnd = performance.now();
          if (G.run) G.run.idleT = 0;   // 조작 없음 패배(10초)로 라운드가 끝나지 않게 (개발 12-17 — 이스라엘 2 '안 끝남'의 원인)
          const live = G.ents.length + (G.skillBodies?.length || 0) + (G.timers || []).filter(t => t.source).length + (G.shots || []).length + (G.zones || []).length;   // 튕기는 탄·구역도 판정 (개발 12-17)   // 타격 3초(0.5초×6, GDD 1-A) 남은 타이머도 판정 시간
          if (!casting && !live) { tEnd = performance.now(); break; } }
        if (tEnd == null) return { timeout: true, ents: G.ents.length, bodies: G.skillBodies?.length || 0 };
        await wait(300);
        const OK_KIND = new Set(['hitReactMark']);   // 원소 상태 = 장수 몸 효과, 정해진 시간대로(GDD 3-1)
        const extra = G.fx.length - fx0, leftFx = G.fx.filter(e => !kinds0.has(e.kind) && !OK_KIND.has(e.kind) && !((e.life ?? 0) - (e.t ?? 0) <= 0.2)), left = leftFx.map(e => e.kind + (e.life != null ? '(남은 ' + ((e.life - (e.t || 0))).toFixed(1) + '초)' : ''));
        const timers = (G.timers || []).filter(t => t.source).length;
        return { timers, castMs: Math.round(tCastEnd - t0), lifeMs: Math.round(tEnd - t0), fxExtra: extra, leftKinds: [...new Set(left)], ents: G.ents.length, bodies: G.skillBodies?.length || 0,
          hero: { dash: !!h.dash, ride: !!(h.ride || h.mount || h.vehicle), alpha: h.alpha ?? 1, hidden: !!h.hidden } };
      }, n);
      const ok = !r.timeout && !r.timers && r.ents === 0 && r.bodies === 0 && r.leftKinds.length === 0 && !r.hero.dash && !r.hero.ride && !r.hero.hidden;
      if (!ok) { bad++; if (OUT) await p.screenshot({ path: `${OUT}/residue-${key}-${n}.png` }); }
      out.push({ id: `${key}-${n}`, ok, ...r });
      await p.waitForTimeout(800);
    }
    if (errs.length) out.push({ id: key, errs });
    await p.close();
  }
  for (const o of out) console.log((o.ok ? '✅ ' : '❌ ') + JSON.stringify(o));
  console.log(bad ? 'FAIL ' + bad : 'PASS'); await b.close();
})();
