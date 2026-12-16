// L·; 스킬 = 키로 범위 원, 좌클릭으로 발사 (사용자 2026-12-16 "제안대로", 기획 전달 GDD 0-3)
//   ① L을 눌렀다 떼도 안 나가요(원만) ② 좌클릭 = 커서 자리에 발사, 횟수 -1, 치기는 안 나감 ③ 우클릭 = 취소, 횟수 그대로, 쏘기 안 나감
//   ④ Esc = 취소(일시정지 안 됨) ⑤ 같은 키 다시 = 취소 ⑥ L 원이 떠 있을 때 ; = 스킬 2로 바뀜 → 좌클릭하면 스킬 2 ⑦ Shift+우클릭(누르는 동안 원·떼면 발사)은 그대로
// 사용: node keyclick.js [나라=germany]
const { chromium } = require('playwright');
const KEY = process.argv[2] || 'germany', BASE = (process.env.G2 || 'http://localhost:8080') + '/web/?flat=1&ailv=1';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, KEY); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.__idle = setInterval(() => { if (!G.run) return; G.run.idleT = 0; for (const f of G.fighters) f.hp = f.maxHp = 1e6; const a = G.fighters[1]; a.skillsLeft = [0, 0]; a.itemSkills = []; a.queuedSkill = null; }, 100); });
  for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || G.fighters.some(f => f.react || f.stun > 0) || !!G.hero.cast)); i++) await p.waitForTimeout(250);
  const st = () => p.evaluate(() => { const h = G.hero, a = G.dbgAim(); return { s1: h.skillsLeft[1], s2: h.skillsLeft[2], aim: a ? a.n : 0, paused: !!G.paused, swing: !!h.swing, shots: G.shots.filter(s => s.owner === h && !s.skill).length, cast: !!(h.cast || h.dash || h.barrage || h.skillBattery) }; });
  const idle = async () => { for (let i = 0; i < 60 && (await p.evaluate(() => { const h = G.hero; return !!(h.cast || h.dash || h.barrage || h.skillBattery || h.swing); })); i++) await p.waitForTimeout(200); await p.waitForTimeout(400); };
  const scr = await p.evaluate(() => { const h = G.hero, v = G.dbgField(h.x + 260, h.y + 40), U = Math.min(innerWidth / 844, innerHeight / 390), bb = document.querySelector('canvas').getBoundingClientRect(); return { x: bb.left + v.x * U, y: bb.top + v.y * U }; });
  await p.mouse.move(scr.x, scr.y); await p.waitForTimeout(200);
  const chk = {}, log = {};
  // ① 눌렀다 떼기 → 원만
  let s0 = await st(); await p.keyboard.press('KeyL'); await p.waitForTimeout(500); let s1 = await st();
  log.press = [s0, s1]; chk.press = s1.aim === 1 && s1.s1 === s0.s1 && !s1.cast;
  // ② 좌클릭 → 발사, 치기 안 나감
  await p.mouse.down({ button: 'left' }); await p.waitForTimeout(80); await p.mouse.up({ button: 'left' }); await p.waitForTimeout(300); let s2 = await st();
  log.fire = s2; chk.fire = s2.aim === 0 && s2.s1 === s0.s1 - 1 && !s2.swing;
  await idle();
  // ③ 우클릭 취소
  s0 = await st(); await p.keyboard.press('KeyL'); await p.waitForTimeout(250);
  await p.mouse.down({ button: 'right' }); await p.waitForTimeout(80); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(500); s1 = await st();
  log.rcancel = s1; chk.rcancel = s1.aim === 0 && s1.s1 === s0.s1 && !s1.cast && s1.shots === 0;
  await idle();
  // ④ Esc 취소, 일시정지 안 됨
  await p.keyboard.press('KeyL'); await p.waitForTimeout(250); await p.keyboard.press('Escape'); await p.waitForTimeout(300); s1 = await st();
  log.esc = s1; chk.esc = s1.aim === 0 && !s1.paused && s1.s1 === s0.s1;
  // ⑤ 같은 키 다시
  await p.keyboard.press('KeyL'); await p.waitForTimeout(250); await p.keyboard.press('KeyL'); await p.waitForTimeout(300); s1 = await st();
  log.again = s1; chk.again = s1.aim === 0 && s1.s1 === s0.s1;
  // ⑥ L → ; 바꾸기 → 좌클릭 = 스킬 2
  await p.keyboard.press('KeyL'); await p.waitForTimeout(200); await p.keyboard.press('Semicolon'); await p.waitForTimeout(200); const sw = await st();
  await p.mouse.down({ button: 'left' }); await p.waitForTimeout(80); await p.mouse.up({ button: 'left' }); await p.waitForTimeout(300); s1 = await st();
  log.swap = [sw, s1]; chk.swap = sw.aim === 2 && s1.s2 === s0.s2 - 1 && s1.s1 === s0.s1;
  await idle();
  // ⑦ Shift+우클릭 그대로
  s0 = await st(); await p.keyboard.down('Shift'); await p.mouse.down({ button: 'right' }); await p.waitForTimeout(300); const hold = await st();
  await p.mouse.up({ button: 'right' }); await p.keyboard.up('Shift'); await p.waitForTimeout(300); s1 = await st();
  log.shift = [hold, s1]; chk.shift = hold.aim === 1 && s1.s1 === s0.s1 - 1;
  chk.errs = !errs.length;
  const ok = Object.values(chk).every(Boolean);
  console.log(JSON.stringify({ ok, bad: Object.keys(chk).filter(k => !chk[k]), log, errs: errs.slice(0, 2) }));
  console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
