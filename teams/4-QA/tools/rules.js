// QA 규칙 점검 (EDD2-25): 원거리 막힘·첫 카드에 '원거리'·대시 쿨 0.3초·점프 시간·무조작 10초 패배(5초 경고)
// 사용: npm run dev 켜 둔 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/rules.js
// 게임 코드는 안 고쳐요. 개발팀 디버그 훅(G.*)만 읽어요.
const { chromium } = require('playwright');
const out = {}, fail = [];
const check = (name, ok, v) => { out[name] = { ok, ...v }; if (!ok) fail.push(name); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${process.env.PORT || 8080}/web/`);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.evaluate(() => { G.scene = 'select'; }); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(() => { G.dbgFreezeAi = true; const h = G.hero, ai = G.fighters[1]; ai.x = h.x + 250; ai.y = h.y; });
  await p.waitForTimeout(500);
  // 1) 라운드 시작엔 쏘기 막힘 (GDD 3-0)
  const s0 = await p.evaluate(() => G.shots.length);
  for (let i = 0; i < 4; i++) { await p.keyboard.press('KeyK'); await p.waitForTimeout(350); }
  const s1 = await p.evaluate(() => G.shots.filter(s => s.owner === G.hero || s.from === G.hero || s.team === G.hero.team).length);
  const shotsAny = await p.evaluate(() => G.shots.length);
  check('rangedLocked', shotsAny - s0 <= 0 && s1 === 0, { shotsBefore: s0, shotsAfter: shotsAny });
  // 2) 첫 화폐 카드 후보에 '원거리'가 꼭 있고, 다시 뽑아도 있음 (GDD 3-0·M-9)
  const pk = await p.evaluate(async () => {
    const r = G.run; G.items.push({ spawn: r.roundT, ordinal: 60, x: G.hero.x, y: G.hero.y, cur: 'KRW' });
    await new Promise(res => setTimeout(res, 400));
    const a = G.itemPick && [...G.itemPick.cards], left0 = G.itemPick && +(G.itemPick.timeLeft ?? (G.itemPick.ends - r.roundT)).toFixed(2);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r' }));
    await new Promise(res => setTimeout(res, 200));
    const b2 = G.itemPick && [...G.itemPick.cards], left1 = G.itemPick && +(G.itemPick.timeLeft ?? (G.itemPick.ends - r.roundT)).toFixed(2);
    return { a, b2, left0, left1 };
  });
  check('rangedCardOffered', !!pk.a && pk.a.includes('ranged') && !!pk.b2 && pk.b2.includes('ranged'), pk);
  check('pickTime30_reroll30', pk.left0 > 29.0 && pk.left0 <= 30.01 && pk.left1 > 29.6 && pk.left1 <= 30.01, { left0: pk.left0, left1: pk.left1 });
  await p.evaluate(() => { if (G.itemPick) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1' })); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Digit1', key: '1' })); } }); await p.waitForTimeout(800);   // 카드 고르기 30초 — 1번을 골라 끝내요
  // 3) 대시 쿨 0.3초 (balance 2): 0.2초 뒤 두 번째는 막히고, 0.4초 뒤는 나감
  // 12-16 충전식 대시(최대 2칸·4초마다 1칸, GDD 3절): 시험마다 2칸으로 채우고 시작
  const dash = async (gapMs) => p.evaluate(async (gap) => {
    const h = G.hero; h.x = 900; h.y = 700; if ('dashCharges' in h) { h.dashCharges = 2; h.dashRefill = 0; } const n0 = h.dashCount || 0;
    const frame = () => new Promise(r => requestAnimationFrame(r));
    const tap = async (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code })); await frame(); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code })); await frame(); };
    await tap('KeyD'); await tap('KeyD');
    const tDash = performance.now(), n1 = h.dashCount || 0, cd = +(h.dashCd || 0).toFixed(2);
    while (performance.now() - tDash < gap) await frame();
    await tap('KeyD'); window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'KeyD' })); const atMs = Math.round(performance.now() - tDash); await frame(); window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD', key: 'KeyD' })); await frame();
    return { first: n1 - n0, second: (h.dashCount || 0) - n1, cdAfterFirst: cd, secondPressAtMs: atMs };
  }, gapMs);
  const d1 = await dash(0); await p.waitForTimeout(800); const d2 = await dash(400);
  check('dashCd0_3', d1.first === 1 && d1.second === 0 && d2.first === 1 && d2.second === 1, { soon: d1, later: d2 });
  // 충전 2칸: 2칸 다 쓰면 세 번째는 막힘(0.4초 간격)
  const d3 = await p.evaluate(async () => {
    const h = G.hero; h.x = 900; h.y = 700; if (!('dashCharges' in h)) return { skip: true }; h.dashCharges = 2; h.dashRefill = 0; const n0 = h.dashCount || 0;
    const frame = () => new Promise(r => requestAnimationFrame(r));
    const tap = async (code) => { window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code })); await frame(); window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code })); await frame(); };
    const wait = async (ms) => { const t = performance.now(); while (performance.now() - t < ms) await frame(); };
    await wait(600); h.dashCharges = 2; h.dashRefill = 0;
    const got = []; for (let i = 0; i < 3; i++) { const a = h.dashCount || 0; await tap('KeyD'); await tap('KeyD'); got.push((h.dashCount || 0) - a); await wait(400); }
    return { got, chargesLeft: h.dashCharges };
  });
  check('dashCharges2', d3.skip || (d3.got[0] === 1 && d3.got[1] === 1 && d3.got[2] === 0), d3);
  // 4) 점프 시간 약 0.35초 · 쿨 없음 (GDD 3-1)
  const jp = await p.evaluate(async () => {
    const h = G.hero; await new Promise(r => setTimeout(r, 400));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
    const t0 = performance.now(); let up = false, t1 = 0;
    while (performance.now() - t0 < 1500) { await new Promise(r => requestAnimationFrame(r)); if (h.jumpT > 0) up = true; else if (up) { t1 = performance.now() - t0; break; } }
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
    await new Promise(r => setTimeout(r, 50)); const again = h.jumpT > 0;
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', key: ' ' }));
    return { airMs: Math.round(t1), jumpedAgainRightAway: again, invulnLeft: G.run.invuln ?? null };
  });
  check('jump0_35', jp.airMs > 250 && jp.airMs < 600 && jp.jumpedAgainRightAway, jp);
  // 5) 무조작 10초 → 그 라운드 패배, 5초 남았을 때부터 경고 (GDD 2-9-4·5-1-7)
  await p.waitForTimeout(1200);
  const idle = await p.evaluate(async () => {
    const r = G.run, w0 = [...(r.wins || [])], round0 = r.round; let warnAt = null; const t0 = performance.now();
    while (performance.now() - t0 < 13000) {
      await new Promise(res => setTimeout(res, 100));
      if (warnAt == null && DUEL_IDLE_LEFT() <= 5.05) warnAt = +r.idleT.toFixed(1);
      if (r.round !== round0 || r.phase === 'ko' || G.scene !== 'play') break;
    }
    function DUEL_IDLE_LEFT() { return 10 - (r.idleT || 0); }
    return { secs: +((performance.now() - t0) / 1000).toFixed(1), idleWarnAtIdleT: warnAt, phase: r.phase, round0, round: r.round, wins0: w0, wins: [...(r.wins || [])] };
  });
  check('idle10', idle.wins[1] === (idle.wins0[1] || 0) + 1 && idle.secs < 12.5, idle);
  out.errs = errs; if (errs.length) fail.push('errs');
  console.log(JSON.stringify(out, null, 1)); console.log(fail.length ? 'FAIL ' + fail.join(',') : 'PASS');
  await b.close(); process.exit(fail.length ? 1 : 0);
})();
