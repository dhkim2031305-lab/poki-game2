// 새 카드 4장 + 투명 망토 빼기 (사용자 2026-12-15 "적용", 카드-제안.md 맨 아래)
//   치명타 10%(2장 20%) 2배 + 큰 숫자 · 처형 상대 체력 20% 이하 +20%(2장 +40%) · 스킬 강화 +15%(2장 +30%, 스킬 총합 상한도 같이) · 응급 치료 최대 체력 10%(넘지 않음, 한 번) · 카드 22장, cloak 없음
// 사용: node newcards.js
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0; const errsAll = [];
  const check = (k, ok, v) => { out[k] = { ok, ...v }; if (!ok) fail++; console.log(k, JSON.stringify(out[k])); };
  const start = async (key = 'germany') => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => errsAll.push(String(e)));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?keyfire=1&flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { clearInterval(G.__idle); G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); });   // 기다리는 동안 자동 패배·상대 스킬 막기
    await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.run.lastHurtT = 1e9; G.structures.forEach(s => { s.dead = true; }); const h = G.hero, ai = G.fighters[1]; h.x = 1200; h.y = 700; ai.x = h.x + 300; ai.y = h.y; for (const f of G.fighters) { f.hp = f.maxHp = 1000; f.inv = 0; f.castTail = 0; } });
    for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await p.waitForTimeout(250);   // AI 첫 스킬의 무적·반응이 지나갈 때까지
    await p.evaluate(() => { for (const f of G.fighters) { f.hp = f.maxHp = 1000; f.inv = 0; f.castTail = 0; } });
    await p.waitForTimeout(300); return p;
  };
  // i가 j에게 피해 100을 줬을 때 실제로 줄어든 체력 (상대 체력을 먼저 frac로 맞춰요)
  const hit = (p, o, frac = 1, crit) => p.evaluate(([o, frac, crit]) => { const a = G.fighters[1]; a.inv = 0; a.react = null; a.castTail = 0; a.hp = a.maxHp * frac; G.dbgCrit = crit; const before = a.hp; G.dbgHit(0, 1, 100, o); a.inv = 0; a.react = null; return Math.round(before - a.hp); }, [o, frac, crit]);
  let p = await start();
  const ids = await p.evaluate(() => G.dbgCardIds());
  const gone = ['cloak', 'big', 'thorns'].filter(k => ids.includes(k)), art = await p.evaluate(() => ['crit', 'exec', 'skillup', 'heal', 'stun'].filter(k => !UI.img['item/card-' + k]?.naturalWidth));
  check('목록', ids.length === 21 && !gone.length && ['crit', 'exec', 'skillup', 'heal', 'stun'].every(k => ids.includes(k)) && !art.length, { n: ids.length, gone, noArt: art });   // 21장 · 뺀 카드 없음 · 새 카드 그림 5장 다 있음
  // 치명타
  const base = await hit(p, { melee: true }, 1, .5);
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'crit'));
  const c1 = await hit(p, { melee: true }, 1, .05), c1no = await hit(p, { melee: true }, 1, .15), c1r = await hit(p, { ranged: true }, 1, .05), c1s = await hit(p, { skill: true }, 1, .05);
  const pop = await p.evaluate(() => { G.dbgCrit = .05; G.fighters[1].critPop = null; G.dbgHit(0, 1, 100, { melee: true }); return !!G.fighters[1].critPop; });
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'crit'));
  const c2 = await hit(p, { melee: true }, 1, .15), c2no = await hit(p, { melee: true }, 1, .25);
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'crit'));   // 세 번째는 안 들어가요
  const c3 = await hit(p, { melee: true }, 1, .25);
  check('치명타', base === 100 && c1 === 200 && c1no === 100 && c1r === 200 && c1s === 100 && pop && c2 === 200 && c2no === 100 && c3 === 100, { base, c1, c1no, c1r, c1s, pop, c2, c2no, c3 });
  await p.close();
  // 처형
  p = await start();
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'exec'));
  const e1low = await hit(p, { melee: true }, .2, .9), e1hi = await hit(p, { melee: true }, .5, .9), e1r = await hit(p, { ranged: true }, .15, .9), e1s = await hit(p, { skill: true }, .15, .9);
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'exec'));
  const e2low = await hit(p, { melee: true }, .2, .9);
  check('처형', e1low === 120 && e1hi === 100 && e1r === 120 && e1s === 120 && e2low === 140, { e1low, e1hi, e1r, e1s, e2low });
  await p.close();
  // 스킬 강화
  p = await start();
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'skillup'));
  const s1 = await hit(p, { skill: true }, 1, .9), s1m = await hit(p, { melee: true }, 1, .9);
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'skillup'));
  const s2 = await hit(p, { skill: true }, 1, .9);
  check('스킬강화', s1 === 115 && s1m === 100 && s2 === 130, { s1, s1m, s2 });
  await p.close();
  // 스킬 강화: 진짜 스킬 한 번 총합 (상한 30×배율 → 카드 1장이면 ×1.15)
  const real = async card => { const q = await start('germany'); await q.evaluate(card => { const h = G.hero, a = G.fighters[1]; if (card) G.dbgCard(h, 'skillup'); for (const f of G.fighters) f.hp = f.maxHp = 1e6; h.skillsLeft[1] = 9; a.x = h.x + 200; a.y = h.y; G.__hp0 = a.hp; G.__si = setInterval(() => { G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); }, card);
    for (let i = 0; i < 60 && (await q.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await q.waitForTimeout(250);   // AI 첫 스킬 무적이 풀릴 때까지
    await q.evaluate(() => { G.__hp0 = G.fighters[1].hp; });
    for (let i = 0, px = null; i < 30; i++) { const c = await q.evaluate(() => [G.cam.x, G.cam.y, G.cam.zoom]); if (px && Math.abs(c[0] - px[0]) < 1 && Math.abs(c[1] - px[1]) < 1 && Math.abs(c[2] - px[2]) < .003) break; px = c; await q.waitForTimeout(300); }   // 카메라가 내 장수 자리에 멈출 때까지 (움직이는 중엔 커서가 맵 밖을 가리켜 스킬이 취소될 수 있어요)
    const scr = await q.evaluate(() => { const ai = G.fighters[1], v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
    await q.mouse.move(scr.x, scr.y); await q.waitForTimeout(200); await q.keyboard.press('KeyL'); await q.waitForTimeout(9000);
    const lost = await q.evaluate(() => { clearInterval(G.__si); return +(G.__hp0 - G.fighters[1].hp).toFixed(1); }); await q.close(); return lost; };
  const r0 = await real(false), r1 = await real(true);
  check('스킬강화-실제', r0 > 0 && Math.abs(r1 / r0 - 1.15) < .02, { r0, r1, ratio: +(r1 / r0).toFixed(3) });
  // 3타 기절 늘리기: 1초 → 1.5초 (2장 2초)
  p = await start();
  const stunOf = () => p.evaluate(() => { const a = G.fighters[1]; a.inv = 0; a.react = null; a.castTail = 0; a.hp = a.maxHp; if (a.statuses?.stun) a.statuses.stun.left = 0; G.dbgCrit = .9; G.dbgHit(0, 1, 10, { melee: true, comboStun: true }); return +(a.statuses?.stun?.left || 0).toFixed(2); });
  const t0 = await stunOf(); await p.evaluate(() => G.dbgCard(G.fighters[0], 'stun')); const t1 = await stunOf(); await p.evaluate(() => G.dbgCard(G.fighters[0], 'stun')); const t2 = await stunOf();
  check('3타기절', t0 === 1 && t1 === 1.5 && t2 === 2, { t0, t1, t2 });
  // 얼음 화살: 0.6초 얼림 + 50% 느려짐 1.5초 · 같은 상대 3초에 한 번만 얼고 그 사이엔 느려짐만(다시 1.5초)
  await p.evaluate(() => { G.dbgCard(G.fighters[0], 'ranged'); G.dbgCard(G.fighters[0], 'ice'); });
  const ice = () => p.evaluate(() => { const a = G.fighters[1]; a.inv = 0; a.react = null; a.castTail = 0; a.hp = a.maxHp; G.dbgCrit = .9; if (a.statuses?.stun) a.statuses.stun.left = 0; G.dbgHit(0, 1, 10, { ranged: true }); const S = a.statuses || {}; return { stun: +(S.stun?.left || 0).toFixed(2), slow: +(S.slow?.left || 0).toFixed(2), power: S.slow?.power }; });
  await p.evaluate(() => { G.fighters[1].iceAt = -99; G.fighters[1].statuses = Object.create(null); });
  const i1 = await ice(); await p.evaluate(() => { const S = G.fighters[1].statuses; if (S.slow) S.slow.left = .4; }); const i2 = await ice();
  await p.evaluate(() => { G.fighters[1].iceAt = G.combatT - 3.1; }); const i3 = await ice();
  check('얼음화살', i1.stun === .6 && i1.slow === 1.5 && i1.power === .5 && i2.stun === 0 && i2.slow === 1.5 && i3.stun === .6, { first: i1, within3s: i2, after3s: i3 });
  await p.close();
  // 응급 치료
  p = await start();
  const h1 = await p.evaluate(() => { const h = G.hero; h.hp = 500; G.dbgCard(h, 'heal'); const a = h.hp; h.hp = 500; G.dbgCard(h, 'heal'); return [a, h.hp]; });
  await p.close(); p = await start();
  const h2 = await p.evaluate(() => { const h = G.hero; h.hp = 950; G.dbgCard(h, 'heal'); return h.hp; });
  check('응급치료', h1[0] === 600 && h1[1] === 500 && h2 === 1000, { half: h1[0], second: h1[1], near: h2 });
  await p.close();
  console.log(errsAll.slice(0, 2).join('\n')); console.log(!fail && !errsAll.length ? 'PASS' : 'FAIL'); await b.close();
})();
