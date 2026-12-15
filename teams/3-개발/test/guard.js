// 막기·맞는 동작 (GDD 3-3 F·G): ① 상대 반대 방향 키를 누르면 막기 — 피해 0·친 쪽 굳음·방패 표시 ② 3번 막으면 막기 깨짐 ③ 안 누르면 맞고 젖힘 ④ 3타는 넘어짐
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(600);
  for (let i=0;i<10 && !(await p.evaluate(()=>G.scene==='select')); i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c=>c.key==='germany'); }); await p.keyboard.press('Enter');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play'&&G.run.phase==='fight')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  await p.evaluate(() => { G.dbgFreezeAi = true; if (G.cam) G.cam.free = false; /* 자유 카메라면 커서 바닥 자리가 장수와 멀어 바라보는 쪽이 커서로 돌아가요 */ G.structures.forEach(s => { s.dead = true; }); for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.dashJump = f.moveDash = null; } }); await p.waitForTimeout(800);
  await p.evaluate(() => { clearInterval(G.__idle); G.__idle = setInterval(() => { if (G.run) G.run.idleT = 0; const a = G.fighters?.[1]; if (a) { a.skillsLeft[1] = a.skillsLeft[2] = 0; a.itemSkills[1] = a.itemSkills[2] = 0; a.queuedSkill = null; } }, 200); });   // 기다리는 동안 자동 패배·상대 스킬 막기
  for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0 || Object.keys(f.statuses || {}).length))); i++) await p.waitForTimeout(250);   // AI가 라운드 시작에 쓴 스킬(무적·기절·반응)이 다 지나갈 때까지
  const place = () => p.evaluate(() => { const h = G.hero, a = G.fighters[1]; h.x = 1200; h.y = 900; a.x = h.x + 45; a.y = h.y; a.dir = { x: -1, y: 0 }; h.hp = 1e6; h.combo = a.combo = 0; h.hitPose = null; h.blockN = 0; h.guardBreak = 0; a.hitStun = 0; });
  const swing = async () => { await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; a.x = h.x + 45; a.y = h.y; a.dir = { x: -1, y: 0 }; a.meleeCd = 0; a.swing = null; G.dbgMelee(1); }); await p.waitForTimeout(260); };
  const out = {};
  await place(); await p.keyboard.down('KeyA'); await p.waitForTimeout(150);
  await swing(); out.block1 = await p.evaluate(() => ({ lost: Math.round(1e6 - G.hero.hp), fx: G.hero.blockFx > 0, aiStun: +(G.fighters[1].hitStun || 0).toFixed(2), guarding: G.hero.guarding }));
  await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; a.x = h.x + 45; a.y = h.y; });
  await swing(); await p.evaluate(() => { const h = G.hero, a = G.fighters[1]; a.x = h.x + 45; a.y = h.y; }); await swing();
  out.break3 = await p.evaluate(() => ({ broke: G.hero.guardBreak > 0, lost: Math.round(1e6 - G.hero.hp) }));
  await p.keyboard.up('KeyA'); await p.waitForTimeout(700);
  await place(); await p.waitForTimeout(100); await swing();
  out.hit = await p.evaluate(() => ({ lost: Math.round(1e6 - G.hero.hp), pose: G.hero.hitPose?.name || null }));
  await place(); await p.evaluate(() => { G.fighters[1].combo = 2; G.fighters[1].swingAt = G.combatT; }); await swing();
  out.third = await p.evaluate(() => ({ pose: G.hero.hitPose?.name || null }));
  const ok = out.block1.lost === 0 && out.block1.fx && out.block1.aiStun > 0 && out.break3.broke && out.hit.lost > 0 && out.hit.pose === 'recoil' && out.third.pose === 'down' && !errs.length;
  out.errs = errs.slice(0, 2); console.log(JSON.stringify(out)); console.log(ok ? 'PASS' : 'FAIL');
  await b.close();
})();
