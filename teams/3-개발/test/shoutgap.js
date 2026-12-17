// v91 B2-009: 외침 말풍선이 왼쪽 스킬 개수 칸(sideHud)과 먹은 카드 줄을 피해요 — QA 캡처 teams/4-QA/shots/2026-12-17/shout2-gap0.png 와 같은 자리(일본 · 왼쪽 끝 · 두 장수 동시 외침)
// 사용: G2=http://localhost:8098 node shoutgap.js [캡처폴더=../캡처-v91]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.argv[2] || path.join(__dirname, '..', '캡처-v91'), G2 = process.env.G2 || 'http://localhost:8080';
fs.mkdirSync(SHOTS, { recursive: true });
const chk = {}, info = {};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(() => { try { localStorage.setItem('aw.langNoticeDone', 'true'); } catch {} });
  await p.goto(G2 + '/web/?flat=1&video=0');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'japan'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; G.__keep = setInterval(() => { if (!G.run) return; G.run.idleT = 0; for (const f of G.fighters) f.hp = f.maxHp = 1e6; }, 100); });
  const ov = (a, c) => a.x0 < c.x1 && a.x1 > c.x0 && a.y0 < c.y1 && a.y1 > c.y0;
  for (const [name, cards] of [['gap0', 0], ['cards', 3]]) {
    if (cards) await p.evaluate(() => { for (const id of ['atk', 'speed', 'djump']) G.dbgCard(G.fighters[0], id); });
    // 두 장수를 왼쪽 끝으로 붙이고 카메라를 그쪽으로 → 말풍선이 왼쪽 칸 옆에 놓일 자리
    await p.evaluate(() => { const [h, a] = G.fighters, f = G.dbgRoof?.() || null; const x0 = f ? f.cx - 520 : 120; h.x = x0 + 30; a.x = x0 + 70; h.y = a.y = (f ? (f.y0 + f.y1) / 2 : 400) - 40; });
    await p.waitForTimeout(700);
    await p.evaluate(() => { G.msgs = G.msgs.filter(m => !m.shout); const [h, a] = G.fighters;
      G.msgs.push({ text: 'Australia! 외침 겹침 시험 문장입니다', sub: null, t: 3, life0: 3, shout: true, owner: a }, { text: '日本! 외침 겹침 시험 문장입니다', sub: null, t: 3, life0: 3, shout: true, owner: h }); });
    await p.waitForTimeout(400);
    info[name] = await p.evaluate(() => ({ side: G.dbgSideHud(), shouts: G.dbgSound().shouts, n: G.msgs.filter(m => m.shout).length }));
    const I = info[name], side = I.side;
    chk[name + '_side'] = !!side && (!cards || side.y1 - side.y0 > 150);
    chk[name + '_both'] = I.shouts.length === 2;
    chk[name + '_noHud'] = !!side && I.shouts.every(s => !ov(s, side));
    chk[name + '_noEach'] = I.shouts.length < 2 || !ov(I.shouts[0], I.shouts[1]);
    await p.screenshot({ path: path.join(SHOTS, `B2-009-shout-${name}.png`) });
    await p.waitForTimeout(2800);
  }
  chk.errors = !errs.length; info.errs = errs.slice(0, 5);
  const R = v => Math.round(v);
  console.log(JSON.stringify(info, (k, v) => (typeof v === 'number' ? R(v) : v)));
  console.log(JSON.stringify(chk));
  console.log(Object.values(chk).every(Boolean) ? 'PASS' : 'FAIL ' + Object.keys(chk).filter(k => !chk[k]).join(','));
  await b.close();
})();
