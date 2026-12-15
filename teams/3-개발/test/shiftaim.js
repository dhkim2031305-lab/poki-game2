// Shift+클릭 = 스킬 범위 보며 쏘기 (사용자 2026-12-15, GDD 1-2): Shift+우클릭 = 스킬1 · Shift+좌클릭 = 스킬2 · 누르는 동안 조준 원 · 떼면 그 자리에 발사 · Shift 먼저 떼면 취소 · 횟수 0이면 안 쏨 · 그동안 치기·쏘기 안 나감
// 사용: node shiftaim.js [나라=korea] [캡처폴더]
const { chromium } = require('playwright');
const key = process.argv[2] || 'korea', SHOTS = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0; const errs = [];
  const check = (k, ok, v) => { if (!ok) fail++; console.log(k, JSON.stringify({ ok, ...v })); };
  const start = async () => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.on('pageerror', e => errs.push(e.message));
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.structures.forEach(s => { s.dead = true; }); G.__si = setInterval(() => { G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); });
    for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await p.waitForTimeout(250);
    await p.evaluate(() => { const F = DATA.DUEL_FIELD, h = G.hero, a = G.fighters[1]; for (const f of G.fighters) f.hp = f.maxHp = 1e6; h.skillsLeft[1] = h.skillsLeft[2] = 5; h.x = F.W / 2 - 250; h.y = F.H / 2; a.x = h.x + 500; a.y = h.y; h.heroSkill = null; h.swing = null; G.__h0 = { x: h.x, y: h.y }; });
    for (let i = 0, px = null; i < 30; i++) { const c = await p.evaluate(() => [G.cam.x, G.cam.y, G.cam.zoom]); if (px && Math.abs(c[0] - px[0]) < 1 && Math.abs(c[1] - px[1]) < 1 && Math.abs(c[2] - px[2]) < .003) break; px = c; await p.waitForTimeout(300); }   // 카메라가 내 장수 자리에 멈출 때까지 (움직이는 중엔 커서가 맵 밖을 가리켜 스킬이 취소될 수 있어요)
    return p;
  };
  const st = p => p.evaluate(() => { const h = G.hero, k = h.heroSkill; return { aim: G.dbgAim(), left: [h.skillsLeft[1], h.skillsLeft[2]], cast: k ? { n: k.n, dx: Math.round(k.tx - G.__h0.x), dy: Math.round(k.ty - G.__h0.y) } : null, swing: !!h.swing, shots: G.shots.length }; });
  // ① Shift+우클릭 = 스킬 1 (왼쪽 위에 두고 누름 → 원 보임 → 아래로 옮겨서 뗌 → 뗀 자리로 발사)
  let p = await start();
  await p.mouse.move(380, 170); await p.keyboard.down('Shift'); await p.mouse.down({ button: 'right' }); await p.waitForTimeout(600);
  const h1 = await st(p); if (SHOTS) await p.screenshot({ path: `${SHOTS}/shiftaim-${key}-hold.png` });
  await p.mouse.move(640, 600); await p.waitForTimeout(400); await p.mouse.up({ button: 'right' }); await p.keyboard.up('Shift'); await p.waitForTimeout(700);
  const r1 = await st(p);
  check('우클릭-스킬1', h1.aim?.n === 1 && h1.aim.shift && !h1.cast && h1.left[0] === 5 && h1.shots === 0 && r1.cast?.n === 1 && r1.cast.dy > 40 && Math.abs(r1.cast.dx) < 80 && r1.left[0] === 4 && !r1.aim, { hold: h1, rel: r1 });
  await p.close();
  // ② Shift+좌클릭 = 스킬 2 (그동안 치기 안 나감)
  p = await start();
  await p.mouse.move(380, 170); await p.keyboard.down('Shift'); await p.mouse.down({ button: 'left' }); await p.waitForTimeout(600);
  const h2 = await st(p);
  await p.mouse.up({ button: 'left' }); await p.keyboard.up('Shift'); await p.waitForTimeout(700);
  const r2 = await st(p);
  check('좌클릭-스킬2', h2.aim?.n === 2 && !h2.cast && !h2.swing && h2.left[1] === 5 && r2.cast?.n === 2 && r2.cast.dx < -40 && r2.cast.dy < -40 && r2.left[1] === 4, { hold: h2, rel: r2 });
  await p.close();
  // ③ Shift를 먼저 떼면 취소 (횟수 그대로) ④ 횟수 0이면 원은 보이고 안 쏨 ⑤ Shift 없이 좌클릭은 평소처럼 치기
  p = await start();
  await p.mouse.move(380, 170); await p.keyboard.down('Shift'); await p.mouse.down({ button: 'right' }); await p.waitForTimeout(400);
  await p.keyboard.up('Shift'); await p.waitForTimeout(200); const c1 = await st(p); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(700);
  const c2 = await st(p);
  check('Shift먼저-취소', !c1.aim && !c2.cast && c2.left[0] === 5 && c2.shots === 0, { afterShiftUp: c1, afterMouseUp: c2 });
  await p.evaluate(() => { G.hero.skillsLeft[1] = 0; G.hero.itemSkills[1] = 0; });
  await p.keyboard.down('Shift'); await p.mouse.down({ button: 'right' }); await p.waitForTimeout(400); const z1 = await st(p);
  await p.mouse.up({ button: 'right' }); await p.keyboard.up('Shift'); await p.waitForTimeout(700); const z2 = await st(p);
  check('횟수0', z1.aim?.n === 1 && !z2.cast && z2.left[0] === 0, { hold: z1, rel: z2 });
  await p.waitForTimeout(600); await p.mouse.down({ button: 'left' }); await p.waitForTimeout(60); await p.mouse.up({ button: 'left' });
  let sw = false; for (let i = 0; i < 20 && !sw; i++) { await p.waitForTimeout(50); sw = await p.evaluate(() => !!G.hero.swing); }
  check('평소-좌클릭-치기', sw, {});
  await p.close();
  console.log(errs.slice(0, 2).join('\n')); console.log(!fail && !errs.length ? 'PASS' : 'FAIL'); await b.close();
})();
