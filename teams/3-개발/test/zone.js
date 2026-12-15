// 점령 구역 (GDD 2-14 [제안], 2026-12-13): ① 켜지는 때·예고 ② 밖 시계 줄기·안에서 1초면 다시 가득 ③ 내 시계 0 = 라운드 패배('zone')
//   ④ 둘 다 0 = 무승부 ⑤ AI는 밖 시계 4초 아래면 구역으로 걸어 들어가요 · 캡처는 SHOTS 폴더
// 사용: SHOTS=<폴더> node zone.js usa   (dev 서버 localhost:8080)
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || '.';
const key = process.argv[2] || 'usa';
async function start(b) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?roof=0');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(500); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  return { p, errs };
}
const C = '(() => { const z = G.dbgZoneC(), cx = z.stand?.x ?? z.x, cy = z.stand?.y ?? z.y, off = z.stand ? 0 : 60;';   // stand = 가운데가 막힌 그림 윗면(미국)에서 설 자리 (2026-12-14)
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = {}; let ok = true;
  { // ①~③
    const { p, errs } = await start(b);
    await p.evaluate(() => { G.dbgFreezeAi = true; G.cam.free = false; for (const f of G.fighters) f.hp = f.maxHp = 1e6; });
    out.before = await p.evaluate(() => ({ t: +G.run.roundT.toFixed(1), left: G.hero.zoneLeft ?? null }));
    await p.evaluate(() => { G.run.roundT = 7.5; }); await p.waitForTimeout(400);
    out.warn = await p.evaluate(() => ({ msg: G.msgs.map(m => m.text).join(' | ') }));
    await p.screenshot({ path: `${SHOTS}/zone-${key}-warn.png` });
    await p.evaluate(C + ' const a = G.fighters[1]; a.x = cx; a.y = cy; a.level = G.dbgTop(cx, cy); a.high = a.level > 0; G.run.roundT = 10.2; })()');
    await p.waitForTimeout(1500);
    out.on = await p.evaluate(() => ({ me: +(G.hero.zoneLeft ?? -1).toFixed(2), ai: +(G.fighters[1].zoneLeft ?? -1).toFixed(2), aiIn: G.fighters[1].zoneIn > 0, t: G.run.roundT, ph: G.run.phase }));
    await p.screenshot({ path: `${SHOTS}/zone-${key}-on.png` });
    await p.evaluate(() => { G.cam.free = true; G.cam.zoom = .7; const F = DATA.DUEL_FIELD.floor; G.cam.x = F.x0 + 150; G.cam.y = F.y1 - 150; G.cam.manualAt = performance.now() / 1000; G.hero.zoneLeft = 4.2; });
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${SHOTS}/zone-${key}-arrow.png` });
    // 안에 들어가면 1초 뒤 다시 가득
    await p.evaluate(C + ' const h = G.hero; h.x = cx + off; h.y = cy; h.level = G.dbgTop(cx, cy); h.high = h.level > 0; G.cam.free = false; })()');
    await p.waitForTimeout(400); const mid = await p.evaluate(() => +(G.hero.zoneLeft ?? -1).toFixed(2));
    await p.waitForTimeout(1100); const full = await p.evaluate(() => +(G.hero.zoneLeft ?? -1).toFixed(2));
    out.refill = { mid, full };
    await p.screenshot({ path: `${SHOTS}/zone-${key}-inside.png` });
    // 밖으로 나가 시계 0 → 패배
    await p.evaluate(() => { const F = DATA.DUEL_FIELD.floor, h = G.hero; h.x = F.x0 + 80; h.y = F.y1 - 80; h.level = 0; h.high = false; h.platLift = 0; h.zoneLeft = .6; });
    for (let i = 0; i < 40 && !(await p.evaluate(() => G.run.phase === 'ko')); i++) await p.waitForTimeout(100);
    out.lose = await p.evaluate(() => ({ phase: G.run.phase, reason: G.run.reason, winner: G.run.winner, wins: [...G.run.wins] }));
    await p.waitForTimeout(150); await p.screenshot({ path: `${SHOTS}/zone-${key}-lose.png` });
    out.errs1 = errs.slice(0, 2); await p.close();
    ok = ok && out.before.left == null && /3/.test(out.warn.msg) && out.on.me < 9.2 && out.on.ai === 10 && mid < 10 && full === 10 && out.lose.reason === 'zone' && out.lose.winner === 1 && !errs.length;
  }
  { // ④ 둘 다 0 = 무승부
    const { p, errs } = await start(b);
    await p.evaluate(() => { G.dbgFreezeAi = true; for (const f of G.fighters) f.hp = f.maxHp = 1e6; G.run.roundT = 10.1; });
    await p.waitForTimeout(300);
    await p.evaluate(() => { const F = DATA.DUEL_FIELD?.floor || { x0: 60, y0: 60, x1: G.dbgZoneC().x * 2 - 60, y1: G.dbgZoneC().y * 2 - 60 }; G.fighters.forEach((f, i) => { f.x = i ? F.x1 - 40 : F.x0 + 40; f.y = i ? F.y1 - 40 : F.y0 + 40; f.level = 0; f.high = false; f.zoneLeft = .4; }); });   // 둘 다 원 밖 구석 (맵 0.9배로 시작 자리가 줄어드는 원 안에 들어와서 무승부가 안 나던 것)
    for (let i = 0; i < 40 && !(await p.evaluate(() => G.run.phase === 'ko')); i++) await p.waitForTimeout(100);
    out.draw = await p.evaluate(() => ({ reason: G.run.reason, winner: G.run.winner, wins: [...G.run.wins] }));
    out.errs2 = errs.slice(0, 2); await p.close();
    ok = ok && out.draw.reason === 'zone' && out.draw.winner == null && out.draw.wins[0] === 1 && out.draw.wins[1] === 1 && !errs.length;
  }
  { // ⑤ AI가 구역으로 (밖 시계 3.9에서 시작 · 1.5 아래로는 안 내려가게 잡아 둬서 10이 되면 = 구역 안에서 1초를 채운 것)
    const { p, errs } = await start(b);
    await p.evaluate(() => { for (const f of G.fighters) f.hp = f.maxHp = 1e6; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1]; h.x = F.x0 + 60; h.y = F.y0 + 60; h.level = 0; h.high = false; G.run.roundT = 10.1; });
    await p.waitForTimeout(300);
    await p.evaluate(() => { G.hero.zoneLeft = 1e9; const a = G.fighters[1], F = DATA.DUEL_FIELD.floor; a.x = F.x1 - 120; a.y = F.y1 - 100; a.level = 0; a.high = false; a.zoneLeft = 3.9; });
    const t0 = Date.now(); let got = null, track = [];
    while (Date.now() - t0 < 30000) {
      const s = await p.evaluate(() => { const { x: cx, y: cy } = G.dbgZoneC(), a = G.fighters[1]; G.hero.zoneLeft = 1e9; G.run.idleT = 0; /* 조작 없음 패배 막기 */ if (a.zoneLeft < 1.5) a.zoneLeft = 1.5; return { d: Math.round(Math.hypot(a.x - cx, a.y - cy)), lvl: a.level || 0, left: +(a.zoneLeft ?? -1).toFixed(1), seek: !!a.zoneSeek, phase: G.run.phase }; });
      track.push(s.d + '/' + s.lvl); if (s.left >= 10) { got = (Date.now() - t0) / 1000; break; }
      await p.waitForTimeout(250);
    }
    await p.screenshot({ path: `${SHOTS}/zone-${key}-ai.png` });
    out.ai = { reachedSec: got, track: track.filter((_, i) => i % 4 === 0).join(' ') }; out.errs3 = errs.slice(0, 2); await p.close();
    ok = ok && got != null && !errs.length;
  }
  console.log(JSON.stringify(out)); console.log(ok ? 'PASS' : 'FAIL'); await b.close();
})();
