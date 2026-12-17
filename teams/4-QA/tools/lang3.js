// 두 번째 판 언어 — 실제 길 (B2-010 = 게임 1 B-012): 언어 안 고른 채 한국으로 경기 끝까지(상대 체력 0으로 라운드 넘김)
// → 결과 화면 Enter '다시 하기'(같은 장수) → 키 안내 · 결과 화면 Esc(나가기) → 일본 고름 → 키 안내. 카드·결과 장면에서도 I18N.lang 기록.
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/lang3.js [캡처폴더]
const { chromium } = require('playwright');
const OUT = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message.slice(0, 120)));
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear());
  const hint = async () => { for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); const h = await p.evaluate(() => G.scene === 'play' && (G.msgs || []).find(m => m.hint)?.text); if (h) return h; await p.waitForTimeout(100); } return null; };
  const seen = {};
  const playToResult = async (tag) => {
    for (let i = 0; i < 600; i++) {
      const st = await p.evaluate(() => { const s = G.scene, ph = G.run?.phase; if (s === 'play' && ph === 'fight') { const a = G.fighters.find(f => f.team !== G.hero.team); if (a && !a.dead) a.hp = 0; } return { s, ph, lang: I18N.lang, card: !!(G.itemPick || G.cardPick) }; });
      const k = st.s + (st.card ? '/card' : '') ; (seen[tag] = seen[tag] || {})[k] = st.lang;
      if (st.card) await p.keyboard.press('Digit1');
      if (st.s === 'result') { await p.waitForTimeout(900); if (OUT) await p.screenshot({ path: `${OUT}/lang3-result-${tag}.png` }); return true; }
      await p.waitForTimeout(150);
    }
    return false;
  };
  const out = []; let fail = 0;
  const want = async k => p.evaluate(k => { const c = DATA.COUNTRIES.find(c => c.key === k); return { lang: c.lang, text: I18N.t('x.keysShort', null, c.lang) }; }, k);
  await p.evaluate(() => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
  const ko = await want('korea'), ja = await want('japan');
  let h = await hint(); out.push({ step: '1판 한국', ok: h === ko.text }); if (h !== ko.text) fail++;
  if (!(await playToResult('1'))) { out.push({ step: '1판 결과까지', ok: false }); fail++; }
  await p.keyboard.press('Enter');   // 다시 하기 (같은 장수)
  h = await hint(); out.push({ step: '2판 같은 장수(결과 Enter)', ok: h === ko.text, hint: (h || '').slice(0, 30) }); if (h !== ko.text) fail++;
  if (!(await playToResult('2'))) { out.push({ step: '2판 결과까지', ok: false }); fail++; }
  await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  for (let i = 0; i < 20 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'japan'); }); await p.keyboard.press('Enter');
  h = await hint(); out.push({ step: '3판 다른 장수 일본(결과 Esc→고르기)', ok: h === ja.text, hint: (h || '').slice(0, 30) }); if (h !== ja.text) fail++;
  for (const [t, m] of Object.entries(seen)) for (const [k, l] of Object.entries(m)) if (/play|result|card/.test(k) && l !== 'ko') { out.push({ step: `${t}판 ${k} 언어`, ok: false, lang: l }); fail++; }
  console.log(JSON.stringify({ out, seen, errs }, null, 1)); console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
