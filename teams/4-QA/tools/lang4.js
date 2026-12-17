// 두 번째 판 카드 글자 언어 (checklist 22.78 남은 칸): 언어 안 고른 채 한국으로 한 경기 끝 → 결과 Enter '다시 하기' →
// 화폐에 내 장수를 옮겨 카드 고르기 열기 → 캡처 + I18N.lang. 사용: NODE_PATH=$(npm root -g) node teams/4-QA/tools/lang4.js <캡처폴더> [나라=korea]
const { chromium } = require('playwright');
const [OUT, KEY = 'korea'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear());
  await p.evaluate(k => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, KEY); await p.keyboard.press('Enter');
  for (let i = 0; i < 800; i++) {   // 1판: 상대 체력 0으로 끝까지
    const s = await p.evaluate(() => { if (G.scene === 'map') return 'map'; if (G.scene === 'play' && G.run.phase === 'fight') { const a = G.fighters.find(f => f.team !== G.hero.team); if (a && !a.dead) a.hp = 0; } if (G.itemPick) return 'card'; return G.scene; });
    if (s === 'map') await p.keyboard.press('Enter'); if (s === 'card') await p.keyboard.press('Digit1'); if (s === 'result') break; await p.waitForTimeout(150);
  }
  await p.waitForTimeout(900); await p.keyboard.press('Enter');   // 다시 하기
  let pick = null;
  for (let i = 0; i < 600 && !pick; i++) {
    pick = await p.evaluate(() => { if (G.scene === 'map') return null; if (G.itemPick) return { lang: I18N.lang, n: G.itemPick.cards.length, cards: G.itemPick.cards };
      if (G.scene === 'play' && G.run.phase === 'fight') { G.dbgFreezeAi = true; const it = (G.items || []).find(x => !x.taken && x.cur); if (it) { G.hero.x = it.x; G.hero.y = it.y; } } return null; });
    if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
  }
  if (pick) { await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}/lang4-card-${KEY}.png` }); }
  const want = await p.evaluate(k => DATA.COUNTRIES.find(c => c.key === k).lang, KEY);
  console.log(JSON.stringify({ pick, want, errs })); console.log(pick && pick.lang === want ? 'PASS (글자는 캡처로 확인)' : 'FAIL'); await b.close();
})();
