// 점프로 낮은 장애물 넘기 (GDD 3-1): 상자 앞에서 걷기만 → 막힘 · 달리며 점프 → 넘어감 · 높은 구조물은 점프해도 막힘
const { chromium } = require('playwright');
async function run(b, kind, jump) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.evaluate(() => { G.scene = 'select'; G.setup = { mode: 'ai', size: 1, style: 'sim' }; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); });
  await p.keyboard.press('Enter');
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => G.scene === 'play')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  for (let i = 0; i < 60; i++) { if (await p.evaluate(() => G.run.phase === 'fight')) break; await p.waitForTimeout(100); }
  const info = await p.evaluate(k => { G.dbgFreezeAi = true; G.fighters[1].y = G.hero.y - 300; const s = G.structures.find(s => s.kind === k && Math.abs(s.y - DATA.DUEL_FIELD.H / 2) < 5) || G.structures.find(s => s.kind === k); if (!s) return null; for (const o of G.structures) if (o !== s && Math.abs(o.y - s.y) < 80) o.dead = true; const h = G.hero; h.x = s.x - s.r - h.r - 30; h.y = s.y; window.__iv = setInterval(() => { G.run.idleT = 0; }, 200); return { sx: Math.round(s.x), r: s.r, x0: Math.round(h.x) }; }, kind);
  if (!info) { await p.close(); return { kind, none: true }; }
  await p.keyboard.down('KeyD'); await p.waitForTimeout(jump ? 60 : 900);
  if (jump) { await p.keyboard.press('Space'); await p.waitForTimeout(900); }
  await p.keyboard.up('KeyD');
  const x1 = await p.evaluate(() => Math.round(G.hero.x));
  await p.close();
  return { kind, jump, ...info, x1, passed: x1 > info.sx + info.r, errs: p.errs.slice(0, 2) };
}
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const out = []; for (const [k, j] of [['crate', false], ['crate', true], ['pillar', true], ['wall', true]]) out.push(await run(b, k, j));
  console.log(JSON.stringify(out)); await b.close(); })();
