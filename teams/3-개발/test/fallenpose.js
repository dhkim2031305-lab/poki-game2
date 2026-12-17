// v91 팀전 쓰러짐 그림 (B2-014 후속, EDD2-15): 2대2 싸움 중 쓰러진 장수 = 누운 그림 fallen/<나라> · 옥상 밖으로 떨어져 쓰러져도 아래층 바닥에 누움 · 1대1 KO는 예전 그대로(옅어지고 납작)
//   녹화 모드(?rec=1, G.rec.step)로 프레임을 고정해 재고, 카메라를 쓰러진 장수에 맞춰 캡처해요
// 사용: G2=http://localhost:8098 node fallenpose.js [캡처폴더=../캡처-v91]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.argv[2] || path.join(__dirname, '..', '캡처-v91'), G2 = process.env.G2 || 'http://localhost:8080';
fs.mkdirSync(SHOTS, { recursive: true });
const chk = {}, info = {};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  async function start(team) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
    await p.addInitScript(() => { try { localStorage.setItem('aw.langNoticeDone', 'true'); } catch {} });
    await p.goto(G2 + '/web/?rec=1&video=0');
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    if (team) {
      for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
      await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      await p.evaluate(() => { G.setup.size = 2; G.setup.style = 'sim'; });
      await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    }
    for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'usa'); }); await p.keyboard.press('Enter');
    for (let i = 0; i < 100; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; if (s === 'map') { await p.evaluate(() => { G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === 'usa'); }); await p.keyboard.press('Enter'); } await p.waitForTimeout(200); }
    for (let i = 0; i < 300; i++) { const ph = await p.evaluate(() => { G.rec.step(.25); return G.run?.phase; }); if (ph === 'fight') break; }
    await p.evaluate(() => { G.dbgFreezeAi = true; for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.react = null; } });
    return p;
  }
  const step = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) G.rec.step(1 / 30); }, n);
  const aim = (p, i) => p.evaluate(i => { const f = G.fighters[i]; G.cam.auto = false; G.cam.free = true; G.cam.x = f.x; G.cam.y = f.y; G.cam.zoom = 2.4; G.cam.shiftX = 0; G.cam.shiftY = .05; G.cam.lift = f.platLift || 0; G.cam.manualAt = 1e12; }, i);
  const ready = async p => { for (let i = 0; i < 300; i++) { const ok = await p.evaluate(() => { G.rec.step(1 / 30); return G.rec.ready(); }); if (ok && i > 4) break; } };
  // ① 2대2: 싸움 중 상대 하나 쓰러짐 → 누운 그림
  let p = await start(true);
  info.team = await p.evaluate(() => ({ size: G.run.size, n: G.fighters.length, keys: G.fighters.map(f => f.country.key) }));
  const foe = await p.evaluate(() => G.fighters.findIndex(f => f.team !== G.hero.team));
  await p.evaluate(i => { const f = G.fighters[i], h = G.hero; f.x = h.x + 140; f.y = h.y; f.hp = 0; }, foe);
  await step(p, 2);
  info.down1 = await p.evaluate(i => G.dbgDown(i), foe);
  chk.teamFallenArt = info.down1.dead && info.down1.art === 'fallen/' + info.team.keys[foe];
  chk.stillFight = await p.evaluate(() => G.run.phase === 'fight');
  await step(p, 20); await aim(p, foe); await ready(p);
  await p.screenshot({ path: path.join(SHOTS, 'fallen-team-2v2.png') });
  // ② 옥상 밖으로 떨어져 쓰러짐(fellOff): 아래층 바닥까지 내려앉아 누움
  const foe2 = await p.evaluate(() => G.fighters.findIndex(f => f.team === G.hero.team && f !== G.hero));   // 우리 팀 동료로 (상대 둘 다 쓰러지면 라운드가 끝나요)
  info.roof = await p.evaluate(() => { const RF = G.dbgRoof(); return RF && { k: RF.k, y1: RF.y1 | 0, cx: RF.cx | 0, solo: !!RF.solo }; });
  if (info.roof && !info.roof.solo) {
    info.fallStart = await p.evaluate(i => { const f = G.fighters[i], RF = G.dbgRoof(); f.hp = 1e6; f.x = RF.cx + 200; f.y = RF.y1 + 60; f.level = 0; f.high = false; f.ramp = null; f.jumpT = 0; f.moveDash = null; f.dash = null; return { lift: f.platLift || 0 }; }, foe2);
    await step(p, 1);
    info.fall1 = await p.evaluate(i => G.dbgDown(i), foe2);
    await step(p, 45);
    info.fall2 = await p.evaluate(i => G.dbgDown(i), foe2);
    chk.fellOffFallen = info.fall1.dead && info.fall1.fellOff && info.fall2.art === 'fallen/' + info.team.keys[foe2];
    chk.fellOffSettles = info.fallStart.lift > 20 && Math.abs(info.fall2.lift - info.fall2.want) < 1;
    await aim(p, foe2); await ready(p);
    await p.screenshot({ path: path.join(SHOTS, 'fallen-team-felloff.png') });
  } else chk.fellOffFallen = chk.fellOffSettles = 'no-roof';
  info.errsTeam = p.errs.slice(0, 5); chk.errorsTeam = !p.errs.length;
  await p.close();
  // ③ 1대1 KO: 누운 그림 안 씀(예전 그대로)
  p = await start(false);
  await p.evaluate(() => { const a = G.fighters[1]; a.hp = 0; });
  await step(p, 3);
  info.duel = await p.evaluate(() => ({ ...G.dbgDown(1), phase: G.run.phase }));
  chk.duelUnchanged = info.duel.dead && info.duel.art === null && info.duel.phase === 'ko';
  info.errsDuel = p.errs.slice(0, 5); chk.errorsDuel = !p.errs.length;
  console.log(JSON.stringify(info, null, 1));
  console.log(JSON.stringify(chk));
  console.log(Object.values(chk).every(v => v === true) ? 'PASS' : 'FAIL ' + Object.keys(chk).filter(k => chk[k] !== true).join(','));
  await b.close();
})();
