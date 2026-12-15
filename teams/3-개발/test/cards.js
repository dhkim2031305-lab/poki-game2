// 새 카드 12종 효과 (기획 카드-제안.md, 사용자 2026-12-09) + 다시 뽑기
// 사용: node teams/3-개발/test/cards.js   (npm run dev 켜 둔 채)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let fail = 0;
  const check = (k, ok, v) => { out[k] = { ok, ...v }; if (!ok) fail++; };
  const start = async (key = 'germany') => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.errs = []; p.on('pageerror', e => p.errs.push(String(e)));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { G.dbgFreezeAi = true; G.run.lastHurtT = 1e9; const h = G.hero, ai = G.fighters[1]; h.x = 1200; h.y = 700; h.dir = { x: 1, y: 0 }; ai.x = h.x + 45; ai.y = h.y; for (const f of G.fighters) { f.hp = f.maxHp = 1000; f.dashJump = null; f.moveDash = null; f.jumpT = 0; } });   // 대시 점프 중이던 AI가 순간이동 뒤에도 날아가지 않게 (2026-12-12)
    for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || !!G.hero.react || G.hero.stun > 0)); i++) await p.waitForTimeout(250);   // AI가 라운드 시작에 쓴 스킬(무적 = 시전 + 끝난 뒤 1초, 맞은 반응)이 다 지나갈 때까지
    await p.evaluate(() => { const h = G.hero, ai = G.fighters[1]; h.x = 1200; h.y = 700; h.dir = { x: 1, y: 0 }; ai.x = h.x + 45; ai.y = h.y; for (const f of G.fighters) { f.hp = f.maxHp = 1000; f.jumpT = 0; } });
    await p.waitForTimeout(300);
    return p;
  };
  const aimAi = async p => { await p.waitForTimeout(120); const scr = await p.evaluate(() => { const ai = G.fighters[1], v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; }); await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(80); };
  const melee = async p => { await aimAi(p); await p.keyboard.press('KeyJ'); await p.waitForTimeout(300); };   // 이어치기 0.5초 안 (2026-12-12)   // PC 치기는 마우스 커서 쪽으로
  let p = await start();
  // 이단 점프
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'djump'));
  const air = await p.evaluate(async () => { G.dbgAct({ k: 'jump' }); await new Promise(r => setTimeout(r, 120)); G.dbgAct({ k: 'jump' }); const t0 = performance.now(); let n = 0; while (G.hero.jumpT > 0 && n++ < 200) await new Promise(r => setTimeout(r, 10)); return { dj: G.hero.djumped === false, ms: Math.round(performance.now() - t0) }; });
  check('djump', air.ms > 200, air);
  // 착지 충격
  await p.evaluate(() => { G.dbgCard(G.fighters[0], 'slam'); G.fighters[1].hp = 1000; });
  await p.evaluate(() => G.dbgAct({ k: 'jump' })); await p.waitForTimeout(900);
  const slam = await p.evaluate(() => Math.round(1000 - G.fighters[1].hp));
  check('slam', slam >= 9 && slam <= 11, { dmg: slam });
  // 빠른 연타: 2타째 기절
  await p.evaluate(() => { G.dbgCard(G.fighters[0], 'combo'); G.hero.combo = 0; const ai = G.fighters[1]; ai.hp = 1000; ai.x = G.hero.x + 40; ai.y = G.hero.y; });
  await melee(p); const s1 = await p.evaluate(() => !!G.fighters[1].statuses?.stun?.left); await p.keyboard.press('KeyJ');   // 이어치기 0.5초 안 (2026-12-12)
  let s2 = false, c2 = null; for (let i = 0; i < 30 && !s2; i++) { await p.waitForTimeout(50); s2 = await p.evaluate(() => G.fighters[1].statuses?.stun?.id === 'combo'); }   // 프레임이 느린 환경에서도 두 번째 치기가 닿을 때까지 (최대 1.5초)
  if (!s2) c2 = await p.evaluate(() => ({ combo: G.hero.combo, swing: !!G.hero.swing, cards: { ...G.hero.itemCards }, foe: { prot: G.dbgProtected(1), st: Object.keys(G.fighters[1].statuses || {}), d: Math.round(G.fighters[1].x - G.hero.x), hp: G.fighters[1].hp } }));
  check('combo', !s1 && s2, { after1: s1, after2: s2, why: c2 });
  // 흡혈 칼날
  await p.evaluate(() => { G.dbgCard(G.fighters[0], 'drain'); G.hero.hp = 500; const ai = G.fighters[1]; ai.x = G.hero.x + 40; ai.y = G.hero.y; });
  await melee(p); const dr = await p.evaluate(() => Math.round(G.hero.hp - 500));
  check('drain', dr > 0, { heal: dr });
  // 무적 +1
  const inv = await p.evaluate(() => { const before = G.fighters[0] === G.hero ? G.run.invuln : G.hero.invuln; G.dbgCard(G.fighters[0], 'shield1'); return { before, after: G.run.invuln }; });
  check('shield1', inv.after === inv.before + 1, inv);
  // 무한 대시
  await p.evaluate(() => G.dbgCard(G.fighters[0], 'dashinf'));
  const dsh = await p.evaluate(async () => { const n0 = G.hero.dashCount; G.dbgAct({ k: 'dash', x: -1, y: 0 }); await new Promise(r => setTimeout(r, 250)); G.dbgAct({ k: 'dash', x: -1, y: 0 }); await new Promise(r => setTimeout(r, 250)); return { dashes: G.hero.dashCount - n0, cd: G.hero.dashCd }; });
  check('dashinf', dsh.dashes === 2 && dsh.cd === 0, dsh);
  // 광폭화: 체력 30% 이하에서 치기 피해 1.4배
  const hitDmg = async () => { await p.evaluate(() => { const ai = G.fighters[1]; ai.hp = 1000; ai.x = G.hero.x + 40; ai.y = G.hero.y; G.hero.combo = 0; G.hero.dir = { x: 1, y: 0 }; }); await melee(p); return p.evaluate(() => 1000 - G.fighters[1].hp); };
  await p.evaluate(() => { G.hero.hp = 1000; delete G.hero.itemCards.combo; });
  const d0 = await hitDmg(); await p.evaluate(() => { G.dbgCard(G.fighters[0], 'berserk'); G.hero.hp = 200; }); const d1 = await hitDmg();
  check('berserk', Math.abs(d1 / d0 - 1.4) < .05, { d0, d1 });
  // 투명 망토는 뺐어요 (사용자 2026-12-15 "적용") — 카드를 줘도 안 들어가고 무적을 써도 투명이 안 돼요
  await p.evaluate(() => { G.dbgCard(G.fighters[0], 'cloak'); G.hero.skillT = 0; });
  await p.evaluate(() => G.dbgAct({ k: 'invuln' })); await p.waitForTimeout(150);
  const c1 = await p.evaluate(() => G.dbgCloaked(0));
  check('cloak-removed', !c1, { cloaked: c1 });
  // 분신
  await p.waitForTimeout(2200);
  const cl = await p.evaluate(() => { G.hero.hp = 600; const n = G.fighters.length; G.dbgCard(G.fighters[0], 'clone'); const c = G.fighters[G.fighters.length - 1]; return { added: G.fighters.length - n, hp: c.hp, clone: !!c.clone, team: c.team === G.hero.team }; });
  check('clone', cl.added === 1 && cl.hp === 300 && cl.clone && cl.team, cl);
  out.errs1 = p.errs; if (p.errs.length) fail++;
  await p.close();
  // 가시 갑옷·얼음 화살 (원거리)
  p = await start('usa');
  await p.evaluate(() => { G.dbgCard(G.fighters[0], 'ranged'); G.dbgCard(G.fighters[0], 'ice'); const ai = G.fighters[1]; ai.x = G.hero.x + 160; ai.y = G.hero.y; ai.hp = G.hero.hp = 1000; });
  const scr = await p.evaluate(() => { const ai = G.fighters[1], v = G.dbgField(ai.x, ai.y), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
  await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(200);
  let slow = false;
  for (let i = 0; i < 6 && !slow; i++) { await p.keyboard.press('KeyK'); for (let k = 0; k < 8 && !slow; k++) { await p.waitForTimeout(40); slow = await p.evaluate(() => !!G.fighters[1].statuses?.slow?.left); } }
  check('ice', slow, { slow });   // 가시 갑옷은 뺐어요 (2026-12-15 카드 정리 2) — 얼림·3초 규칙은 newcards.js
  // 다시 뽑기: 화폐 주워서 카드 3장 → R
  const rr = await p.evaluate(async () => { const r = G.run; G.items.push({ spawn: r.roundT, ordinal: 50, x: G.hero.x, y: G.hero.y, cur: 'KRW' }); await new Promise(res => setTimeout(res, 300)); const a = G.itemPick && [...G.itemPick.cards]; const e0 = G.itemPick?.ends - r.roundT; window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r' })); await new Promise(res => setTimeout(res, 100)); const bb = G.itemPick && [...G.itemPick.cards]; return { a, b: bb, rerolled: G.itemPick?.rerolled, left: +(G.itemPick?.ends - r.roundT).toFixed(1), e0: +e0.toFixed(1) }; });
  check('reroll', !!rr.a && rr.rerolled === true && rr.left > 4, rr);
  await p.screenshot({ path: process.argv[2] || '/tmp/cards.png' });
  out.errs2 = p.errs; if (p.errs.length) fail++;
  console.log(JSON.stringify(out, null, 0)); console.log(fail ? `FAIL ${fail}` : 'PASS');
  await b.close(); process.exit(fail ? 1 : 0);
})();
