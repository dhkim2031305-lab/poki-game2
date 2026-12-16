// 스킬 무적 = 버튼 누른 순간부터 시전 끝나고 1초 뒤까지 + 마지막 1초 깜빡임 (사용자 2026-12-15, GDD 3-00)
//   내 장수가 스킬 1·2 → ① 시전 중 무적 ② 시전이 끝난 뒤 약 1초 더 무적(깜빡임 켜짐) ③ 그동안 상대가 쳐도 피해 0 ④ 1초가 지나면 맞음
// 사용: node casttail.js [나라들=germany,korea,usa]   (스킬마다 새로 열어요 · 시간은 게임 싸움 시계 G.combatT)
const { chromium } = require('playwright');
const KEYS = (process.argv[2] || 'germany,korea,usa').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0; const errsAll = [];
  for (const key of KEYS) for (const n of [1, 2]) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1&roof=0');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { clearInterval(G.__idle); G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); });   // 시험이 기다리는 동안 '가만히 있으면 자동 패배'에 걸리지 않게 · 상대 AI가 스킬을 못 쓰게(쓰면 시전 + 1초 무적이라 결과가 흔들려요)
    await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.run.idleT = 0; G.structures.forEach(s => { s.dead = true; });
      const h = G.hero, a = G.fighters[1];
      for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.react = null; f.inv = 0; f.stun = 0; f.cast = null; f.dash = null; f.barrage = null; f.queuedSkill = null; f.castTail = 0; }
      h.skillsLeft[1] = h.skillsLeft[2] = 9; h.x = 1100; h.y = 900; a.x = h.x + 700; a.y = h.y + 300;
      // 프레임마다: 시전·꼬리 상태를 적고, 꼬리 동안·끝난 뒤 상대가 옆에 붙어 쳐요
      G.__ct = { log: [], hitTail: null, hitAfter: null };
      const near = () => { const h = G.hero, a = G.fighters[1]; a.x = h.x + 34; a.y = h.y; a.dir = { x: -1, y: 0 }; a.level = h.level; a.high = h.high; a.swing = null; a.atkT = 0; a.meleeCd = 0; G.dbgMelee(1); };
      G.__ci = setInterval(() => { const s = G.dbgCastTail(0), c = G.__ct, h = G.hero, t = G.combatT; G.run.idleT = 0; s.t = +t.toFixed(3); s.prot = G.dbgProtected(0); c.log.push(s);
        if (s.blink && !c.tailAt) { c.tailAt = t; c.hpTail = h.hp; }
        if (c.tailAt && !c.afterAt && s.blink) { c.hpBlink = h.hp; near(); }   // 꼬리 동안 계속 쳐요 → 깜빡이는 마지막 순간까지 피해 0이어야 해요 (꼬리가 끝난 바로 그 프레임의 타격은 끝난 뒤로 쳐요)
        if (c.tailAt && !s.blink && !s.casting && !c.afterAt) { c.afterAt = t; c.hitTail = Math.round(c.hpTail - c.hpBlink); c.hpAfter = h.hp; }
        if (c.afterAt && c.hitAfter == null) { if (h.hp < c.hpAfter) c.hitAfter = Math.round(c.hpAfter - h.hp); else if (t - c.afterAt < 3) near(); }   // 끝난 뒤에도 쳐요 → 맞아야 해요 (첫 피해만 적어요)
      }, 30); });
    for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await p.waitForTimeout(250);   // AI가 라운드 시작에 쓴 스킬의 무적(시전 + 끝난 뒤 1초)이 풀릴 때까지
    for (let i = 0, px = null; i < 30; i++) { const c = await p.evaluate(() => [G.cam.x, G.cam.y, G.cam.zoom]); if (px && Math.abs(c[0] - px[0]) < 1 && Math.abs(c[1] - px[1]) < 1 && Math.abs(c[2] - px[2]) < .003) break; px = c; await p.waitForTimeout(300); }   // 카메라가 내 장수 자리에 멈출 때까지 (움직이는 중엔 커서가 맵 밖을 가리켜 스킬이 취소될 수 있어요)
    await p.mouse.move(900, 400); await p.waitForTimeout(150);
    await p.keyboard.press(n === 1 ? 'KeyL' : 'Semicolon'); await p.waitForTimeout(12000);
    const r = await p.evaluate(() => { clearInterval(G.__ci); const c = G.__ct, L = c.log;
      const cast = L.filter(s => s.casting), tail = L.filter(s => s.blink);
      // 마지막으로 이어진 깜빡임 구간: 남은 시간(tail)이 게임 시계와 같은 속도로 1초에서 0까지 줄어드는지 (화면이 멈칫해 늦게 재기 시작해도 맞게)
      let i1 = L.length - 1; while (i1 >= 0 && !L[i1].blink) i1--; let i0 = i1; while (i0 > 0 && L[i0 - 1].blink) i0--;
      const run = i1 >= 0 ? L.slice(i0, i1 + 1) : [], f = run[0], l = run[run.length - 1];
      const rate = run.length > 2 && l.t > f.t ? +((f.tail - l.tail) / (l.t - f.t)).toFixed(2) : null;
      return { rate, tailMax: f ? f.tail : null, tailEnd: f ? +(l.t + l.tail - (f.t - (1 - f.tail))).toFixed(2) : null, castN: cast.length, castSec: cast.length ? +(cast[cast.length - 1].t - cast[0].t).toFixed(2) : 0, unprotCast: cast.filter(s => !s.prot).length,
        tailSec: c.afterAt && c.tailAt ? +(c.afterAt - c.tailAt).toFixed(2) : null, tailUnprot: tail.filter(s => !s.prot).length, hitTail: c.hitTail, hitAfter: c.hitAfter, phase: G.run.phase }; });
    const ok = r.castN > 0 && r.unprotCast === 0 && r.tailSec != null && r.rate > .85 && r.rate < 1.15 && r.tailMax <= 1 && r.tailEnd > .9 && r.tailEnd < 1.1 && r.tailUnprot === 0 && r.hitTail === 0 && r.hitAfter > 0;   // tailEnd = 시전 끝(어림)부터 무적 끝까지 ≈ 1초
    if (!ok) fail++; out[`${key}-${n}`] = { ...r, ok }; console.log(`${key}-${n}`, JSON.stringify(out[`${key}-${n}`]));
    errsAll.push(...errs); await p.close();
  }
  console.log(errsAll.slice(0, 2).join('\n')); console.log(!fail && !errsAll.length ? 'PASS' : 'FAIL'); await b.close();
})();
