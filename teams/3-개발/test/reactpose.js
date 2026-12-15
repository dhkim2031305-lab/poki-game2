// 맞는 반응 10가지 자세 캡처 (기획 EDD2-46, 2026-12-14): AI에게 반응을 걸고 반응 시간의 8·30·55·80·97% 자리에서 멈춰 찍어요
// 사용: node reactpose.js [나라] <캡처폴더>
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const key = process.argv[2] || 'germany', SH = process.argv[3];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.evaluate(() => { DATA.DUEL.zone = null; });
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.mouse.move(640, 360);
  await p.evaluate(() => { G.dbgFreezeAi = true; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1]; for (const f of G.fighters) f.hp = f.maxHp = 1e6;
    h.x = F.x0 + 300; h.y = F.y1 - 200; a.x = h.x + 140; a.y = h.y; for (const f of [h, a]) { f.level = 0; f.high = false; f.platLift = 0; } });
  await p.waitForTimeout(1200);
  const kinds = ['slam', 'rise', 'wave', 'vortex', 'charge', 'volley', 'recoil', 'bind', 'drag', 'stun'];
  for (const k of kinds) for (let i = 0; i < 5; i++) {
    const f = [.08, .3, .55, .8, .97][i];
    await p.evaluate(([k, f]) => { const a = G.fighters[1]; clearInterval(G.__hold); a.react = null; a.inv = 0; a.reactSrc = null; G.dbgHitReact(1, { kind: k, el: 'fire', kneel: k === 'volley' }, 1, 0); a.x = G.hero.x + 140; a.y = G.hero.y; if (a.react) { a.react.dist = 0; } G.run.idleT = 0;
      G.__hold = setInterval(() => { if (a.react) { a.react.t = f * a.react.time; } }, 4); }, [k, f]);
    await p.waitForTimeout(260); await p.screenshot({ path: `${SH}/pose10-${k}-${i}.png` });
  }
  const q = await p.evaluate(() => { clearInterval(G.__hold); return G.dbgField(G.fighters[1].x, G.fighters[1].y, 30); });
  console.log(JSON.stringify(q), JSON.stringify(errs.slice(0, 2))); await b.close();
})();
