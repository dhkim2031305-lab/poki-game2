// 트레일러 실제 플레이 장면 녹화 (출시팀 부탁 2026-12-16, 한 앱 Steam 트레일러 게임 2 부분): HUD 보이게 · 1920×1080 · 30fps
//   장면: fall = 2대2에서 상대를 밀어 옥상 밖으로 떨어뜨려 쓰러뜨림 · zone = 점령 원 안 1대1 치고받기(대시·막기·3타 기절)
//         card = 1대1에서 스킬을 쏜 뒤 화폐를 먹어 카드 3장이 열림 → 싸움 전체가 멈추고 30초 모래시계가 줄어듦 → 1번 카드를 고르면 다시 움직임 (v91 GDD M-9)
//   녹화 모드(?rec=1)는 원래 HUD를 안 그려서, 녹화용 복사본 서버에 recui 패치(HUD·점령 원 보이게)를 한 곳(G2 주소)으로 찍어요
//   출시팀 12-17: 아래 조작 안내 줄 숨김 · fall 마지막 2초는 쓰러진 상대에 줌
// 사용: G2=http://localhost:8096 [STEAM=1] node recplay.js <fall|zone|card> [프레임=195]  → teams/3-개발/녹화/play-<장면>.mp4
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const SCENE = process.argv[2] || 'fall', N = +(process.argv[3] || 195);
const OUTDIR = path.join(__dirname, '..', '녹화'), FRAMES = path.join(require('os').tmpdir(), 'recplay-' + SCENE);
const step = (p, n = 1) => p.evaluate(n => { for (let i = 0; i < n; i++) G.rec.step(1 / 30); G.hurtAt = null; G.hurtFlash = 0; }, n);   // 맞음 빨간 테두리 빼요 (출시팀 12-17 — 쓰러진 장면이 '내가 맞는 장면'처럼 보여서)
(async () => {
  fs.mkdirSync(OUTDIR, { recursive: true }); fs.rmSync(FRAMES, { recursive: true, force: true }); fs.mkdirSync(FRAMES, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('aw.langNoticeDone', 'true'); localStorage.setItem('aw.langPick', '"en"'); } catch {} });   // 화면 글자는 영어로 (출시팀 12-18 play-zone — 고른 나라 말로 바뀌지 않게, 외침은 나라말 그대로)
  if (process.env.STEAM === '1') await p.addInitScript(() => {   // STEAM=1: 스팀판으로 찍어요 (출시팀 12-18 — 스팀 트레일러는 스팀판 화질·규칙 GDD 0-33 등) — platforms/web.js가 넣는 Platform을 이름 'steam'·화질 최대 '높음'으로
    let P; Object.defineProperty(window, 'Platform', { configurable: true, get: () => P, set: v => { P = v && Object.assign(v, { name: 'steam', qualityMax: 'high' }); } });
  });   // 첫 판 언어 안내(3초 알림)는 트레일러에서 빼요
  await p.goto((process.env.G2 || 'http://localhost:8096') + '/web/?rec=1&recui=1&video=0');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(960, 600); await p.waitForTimeout(600);
  await p.evaluate(() => { for (const [k, v] of [['hurtAt', null], ['hurtFlash', 0]]) Object.defineProperty(G, k, { configurable: true, get: () => v, set() {} }); });   // 맞음 빨간 테두리를 그 칸 그리기 전에도 막아요 (출시팀 12-18 — step 뒤에 지우면 맞은 칸에는 이미 그려져 있었어요)
  const team = SCENE === 'fall', me = team || SCENE === 'card' ? 'usa' : 'germany', map = team ? 'usa' : 'italy';   // card: 영어 화면(카드 이름 20개 언어가 아직 다 없어서 B2-019)
  if (team) {
    for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.evaluate(() => { G.setup.size = 2; G.setup.style = 'sim'; });
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  }
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, me); await p.keyboard.press('Enter');
  for (let i = 0; i < 100; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; if (s === 'map') { await p.evaluate(m => { G.mapFocus = DATA.COUNTRIES.findIndex(c => c.key === m); }, map); await p.keyboard.press('Enter'); } await p.waitForTimeout(200); }
  for (let i = 0; i < 900; i++) { const ph = await p.evaluate(() => { G.rec.step(1 / 30); return G.run?.phase; }); if (ph === 'fight') break; }
  const setup = await p.evaluate(team => {
    const RF = G.dbgRoof(), h = G.hero, foes = G.fighters.filter(f => f.team !== h.team), mates = G.fighters.filter(f => f.team === h.team && f !== h);
    for (const f of G.fighters) { f.react = null; f.inv = 0; }
    h.skillsLeft[1] = h.skillsLeft[2] = 9;
    if (team) {
      for (const f of G.fighters) f.hp = f.maxHp = Math.max(f.maxHp, 900);
      const fo = foes[0]; fo.x = RF.cx + 330; fo.y = RF.y1 - 35; h.x = RF.cx + 180; h.y = RF.y1 - 125; h.dir = { x: .8, y: .6 }; fo.dir = { x: -1, y: 0 };   // 앞 가장자리 오른쪽(가운데 계단을 피해서)
      G.cam.auto = false; G.cam.free = true; G.cam.x = RF.cx + 260; G.cam.y = RF.y1 - 110; G.cam.zoom = 1.7; G.cam.shiftX = 0; G.cam.shiftY = .05; G.cam.lift = h.platLift || 0; G.cam.manualAt = 1e12;
      foes[1].x = RF.cx + 330; foes[1].y = RF.y0 + 170; mates[0].x = RF.cx + 180; mates[0].y = RF.y0 + 200;
      return { RF: [RF.cx | 0, RF.y0 | 0, RF.y1 | 0], foe: fo.country.key, mates: mates.map(f => f.country.key), foes: foes.map(f => f.country.key) };
    }
    for (const f of G.fighters) f.hp = f.maxHp = Math.max(f.maxHp, 2000);
    return { RF: [RF.cx | 0, RF.y0 | 0, RF.y1 | 0], foe: foes[0].country.key };
  }, team);
  if (process.env.FOE && setup.foe !== process.env.FOE) { await b.close(); console.log('foe ' + setup.foe + ' ≠ ' + process.env.FOE); process.exit(3); }   // 상대는 무작위라 원하는 나라가 나올 때까지 다시 (FOE=australia)
  if (SCENE === 'zone') {   // 점령 원이 켜질 때까지 (찍지 않고) 시간 넘기기 → 둘을 원 안에, 카메라 고정
    for (let i = 0; i < 2400; i++) { const on = await p.evaluate(() => { G.rec.step(1 / 30); G.run.idleT = 0; G.run.lastHurtT = G.run.roundT; return G.run.zoneOnRound === G.run.round; }); if (on) break; }
    await p.evaluate(() => { const z = G.dbgZoneC?.() || null, h = G.hero, a = G.fighters[1]; for (const f of G.fighters) { f.hp = f.maxHp; f.react = null; f.stun = 0; }
      const cx = z?.x ?? G.dbgRoof().cx, cy = z?.y ?? (G.dbgRoof().y0 + G.dbgRoof().y1) / 2; h.x = cx - 150; h.y = cy + 10; a.x = cx + 60; a.y = cy; h.dir = { x: 1, y: 0 };
      G.cam.auto = false; G.cam.free = true; G.cam.x = cx; G.cam.y = cy; G.cam.zoom = 2.6; G.cam.shiftX = 0; G.cam.shiftY = .06; G.cam.lift = h.platLift || 0; G.cam.manualAt = 1e12; });
  }
  if (SCENE === 'card') {   // 옥상 가운데에 둘을 세우고, 내 앞에 화폐 하나 — 걸어가 먹으면 카드가 열려요
    await p.evaluate(() => { const RF = G.dbgRoof(), h = G.hero, a = G.fighters[1], cx = RF.cx, cy = (RF.y0 + RF.y1) / 2; for (const f of G.fighters) { f.hp = f.maxHp; f.react = null; f.stun = 0; }
      h.x = cx - 170; h.y = cy + 10; a.x = cx + 90; a.y = cy; h.dir = { x: 1, y: 0 }; G.items = [{ spawn: G.run.roundT, ordinal: 1, x: h.x + 75, y: h.y, cur: DATA.CURRENCY_ORDER[0] }];
      G.cam.auto = false; G.cam.free = true; G.cam.x = cx - 40; G.cam.y = cy; G.cam.zoom = 2.4; G.cam.shiftX = 0; G.cam.shiftY = .06; G.cam.lift = h.platLift || 0; G.cam.manualAt = 1e12; });
  }
  for (let i = 0; i < 300; i++) { const ok = await p.evaluate(() => { G.rec.step(1 / 30); return G.rec.ready(); }); if (ok && i > 8) break; }
  await p.evaluate(() => { G.msgs = G.msgs.filter(m => !m.hint); G.rec.step(1 / 30); });   // 첫 칸부터: 조작 안내 줄 숨김 (화로 원뿔 불꽃은 디자인 9bbaed7에서 모델에서 빠짐 — 숨기던 코드 뺌)
  const log = [];
  for (let f = 0; f < N; f++) {
    if (SCENE === 'card') {   // 4칸 스킬 → 10칸부터 오른쪽으로 걸어 화폐 먹기(카드 열리면 손 뗌) → 135칸 1번 카드 → 150칸부터 치기
      if (f === 4) await p.evaluate(() => { const a = G.fighters[1]; G.rec.skill(1, a.x, a.y); });
      if (f === 10) await p.keyboard.down('KeyD');
      if (f >= 10 && f < 135 && await p.evaluate(() => !!G.itemPick)) await p.keyboard.up('KeyD');
      if (f === 60) await p.keyboard.up('KeyD');
      if (f === 135) { await p.keyboard.press('Digit1'); }
      if ([150, 160, 170].includes(f)) { await p.keyboard.down('KeyJ'); await step(p); await p.keyboard.up('KeyJ'); }
    }
    if (SCENE === 'zone') {   // 대시로 붙어서 3타(기절) → 막기 → 다시 치고받기
      if (f === 8) await p.evaluate(() => G.dbgAct({ k: 'dash', x: 1, y: 0 }));
      if ([22, 32, 42, 120, 130, 140].includes(f)) { await p.keyboard.down('KeyJ'); await step(p); await p.keyboard.up('KeyJ'); }
      if (f === 70) await p.keyboard.down('KeyE');
      if (f === 105) await p.keyboard.up('KeyE');
      if (f === 160) await p.evaluate(() => G.dbgAct({ k: 'dash', x: -1, y: 0 }));
    }
    if (team && f === 24) await p.evaluate(() => { const fo = G.fighters.find(x => x.team !== G.hero.team); G.rec.skill(1, fo.x, fo.y); });
    await p.screenshot({ path: path.join(FRAMES, String(f).padStart(4, '0') + '.png') });
    if (f % 15 === 0) log.push(await p.evaluate(f => ({ f, ph: G.run.phase, hp: G.fighters.map(x => Math.round(x.hp)).join('/'), stun: G.fighters.map(x => +(x.stun || 0).toFixed(1)).join('/'), zone: G.run.zoneOnRound === G.run.round, pick: G.itemPick ? +G.itemPick.timeLeft.toFixed(1) : null, frozen: G.dbgFrozen?.(), dead: G.fighters.map(x => x.dead ? 1 : 0).join(''), fell: G.fighters.map(x => x.fellOff ? 1 : 0).join(''), foe: (fo => fo && [fo.x | 0, fo.y | 0, (fo.platLift || 0) | 0])(G.fighters.find(x => x.team !== G.hero.team)) }), f));
    await p.evaluate(([f, team]) => { G.run.idleT = 0; G.run.lastHurtT = G.run.roundT;   // '움직이지 않으면 짐' 안내 안 나오게
      G.msgs = G.msgs.filter(m => !m.hint);   // 아래 조작 안내 줄(x.keysShort) 숨김 — 녹화 모드는 메시지 시간이 안 줄어 계속 남아요
    }, [f, team]);
    await p.evaluate(([f, team, N]) => {
      if (!team) { const a = G.fighters[1], h = G.hero, tx = (h.x + a.x) / 2, ty = (h.y + a.y) / 2; if (f === 0) { G.cam.x = tx; G.cam.y = ty; } G.cam.x += (tx - G.cam.x) * .1; G.cam.y += (ty - G.cam.y) * .1; G.cam.lift = h.platLift || 0; }   // 두 장수 가운데를 부드럽게 따라가요 (출시팀 12-16)
      else { const fo = G.fighters.find(x => x.team !== G.hero.team); if (fo?.dead) { const near = f >= N - 60, k = near ? .1 : .06; G.cam.x += (fo.x - (near ? 0 : 40) - G.cam.x) * k; G.cam.y += (fo.y - (near ? 15 : 60) - G.cam.y) * k; G.cam.lift += ((fo.platLift || 0) - G.cam.lift) * k; if (near) G.cam.zoom += (3.2 - G.cam.zoom) * .08; } }   // 옥상 밖으로 떨어져 쓰러진 상대(쓰러짐 그림, v91)를 카메라가 따라 내려가요
    }, [f, team, N]);
    await step(p);
  }
  await b.close();
  const out = path.join(OUTDIR, 'play-' + SCENE + '.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(FRAMES, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-an', '-movflags', '+faststart', out]);
  console.log(JSON.stringify({ out, setup, frames: N, log, errs: errs.slice(0, 3) }));
})();
