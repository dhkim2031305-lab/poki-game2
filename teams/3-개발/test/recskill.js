// 오프닝 싸움 장면 녹화 (출시팀 부탁 2026-12-14, 대본 ⑤ 22~27초): ?rec=1 녹화 모드로 1920×1080 · 30fps · 150프레임(5초) · UI 없이
// 0~2.5초 스킬 1, 2.5~5초 스킬 2. 프레임 PNG → ffmpeg H.264 → teams/3-개발/녹화/<나라>-skill.mp4
// 사용: node recskill.js <나라키> [상대키=germany] [카메라줌=1.3] [거리=380]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const KEY = process.argv[2] || 'korea', FOE = process.argv[3] || 'germany', ZOOM = +(process.argv[4] || 1.3), GAP = +(process.argv[5] || 380);
const STOP = +(process.env.STOP || 90);
const SHADOW = process.env.SHADOW !== '0', SHAKE = +(process.env.SHAKE || 2.5);
const OUTDIR = path.join(__dirname, '..', '녹화'), FRAMES = path.join(require('os').tmpdir(), 'rec-' + KEY);
(async () => {
  fs.mkdirSync(OUTDIR, { recursive: true }); fs.rmSync(FRAMES, { recursive: true, force: true }); fs.mkdirSync(FRAMES, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?rec=1&video=0' + (process.env.FLAT === '0' ? '' : '&flat=1'));
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(960, 600); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, KEY); await p.keyboard.press('Enter');
  for (let i = 0; i < 100; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  // 싸움 단계까지 시간 넘기기 (녹화 모드는 스스로 안 흘러요)
  for (let i = 0; i < 400; i++) { const ph = await p.evaluate(() => { G.rec.step(1 / 30); return G.run?.phase; }); if (ph === 'fight') break; }
  // 상대를 원하는 나라로 바꾸기는 어려워서 지금 상대 그대로 두고 자리만 잡아요
  const setup = await p.evaluate(([gap, zoom, process_shadow, process_shake]) => {
    G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.rec.shadow?.(1, process_shadow); G.rec.shake?.(process_shake); const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1];
    const cy = (F.y0 + F.y1) / 2;   // 평평한 맵(?flat=1) 가운데
    const cx = (F.x0 + F.x1) / 2;
    for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.level = 0; f.high = false; f.platLift = 0; f.react = null; f.inv = 0; }
    h.x = cx - gap * .62; h.y = cy; a.x = cx + gap * .38; a.y = cy; h.dir = { x: 1, y: 0 }; a.dir = { x: -1, y: 0 };
    h.skillsLeft[1] = h.skillsLeft[2] = 9; G.run.idleT = 0;
    G.cam.auto = false; G.cam.free = true; G.cam.x = cx + gap * .05; G.cam.y = cy; G.cam.zoom = zoom; G.cam.shiftX = 0; G.cam.shiftY = .08; G.cam.lift = 0; G.cam.manualAt = 1e12;
    return { foe: a.country.key, h: [h.x, h.y], a: [a.x, a.y] };
  }, [GAP, ZOOM, SHADOW, SHAKE]);
  for (let i = 0; i < 300; i++) { const ok = await p.evaluate(() => { G.rec.step(1 / 30); return G.rec.ready(); }); if (ok && i > 20) break; await p.waitForTimeout(20); }
  // 녹화: 150프레임
  const N = +(process.env.N || 150);
  if (process.env.N) console.log(JSON.stringify(await p.evaluate(() => ({ cam: { ...G.cam, touch: undefined }, h: [G.hero.x, G.hero.y] }))));
  for (let f = 0; f < N; f++) {
    if (f === 3) await p.evaluate(stop => { const a = G.fighters[1], h = G.hero, d = Math.hypot(a.x - h.x, a.y - h.y) || 1; G.rec.skill(1, a.x - (a.x - h.x) / d * stop, a.y - (a.y - h.y) / d * stop); }, STOP);   // 돌진은 상대 바로 앞까지 (겹치지 않게)
    if (f === 75) await p.evaluate(() => { const a = G.fighters[1]; G.rec.skill(2, a.x, a.y); });
    await p.evaluate(f => { const a = G.fighters[1], h = G.hero, tx = h.x * .55 + a.x * .45, ty = (h.y + a.y) / 2; if (f === 0) { G.cam.x = tx; G.cam.y = ty; } G.cam.x += (tx - G.cam.x) * .12; G.cam.y += (ty - G.cam.y) * .12; G.rec.step(1 / 30); }, f);   // 카메라는 두 장수 사이(한국 쪽 조금)를 부드럽게 따라가요
    await p.screenshot({ path: path.join(FRAMES, String(f).padStart(4, '0') + '.png') });
  }
  await b.close();
  if (process.env.N) return console.log('frames', FRAMES);
  const out = path.join(OUTDIR, KEY + '-skill.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(FRAMES, '%04d.png'), '-frames:v', '150', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-an', '-movflags', '+faststart', out]);
  console.log(JSON.stringify({ out, setup, frames: fs.readdirSync(FRAMES).length, errs: errs.slice(0, 3) }));
})();
