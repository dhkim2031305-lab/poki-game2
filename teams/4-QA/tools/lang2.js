// 두 번째 판 언어 (게임 1 afab6527 공통 규칙, 2026-12-16): 언어 안 고른 채 영어 아닌 나라로 한 판 → 두 번째 판(같은 장수·다른 장수)에서
// 키 안내 한 줄이 그 나라 말인지. 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/lang2.js
const { chromium } = require('playwright');
const SEQ = (process.argv[2] || 'korea,korea,japan').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(() => localStorage.clear());
  const out = []; let fail = 0;
  for (const [n, key] of SEQ.entries()) {
    await p.evaluate(() => { G.scene = 'select'; }); await p.waitForTimeout(500);
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    let hint = null;
    for (let i = 0; i < 400 && !hint; i++) { if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); hint = await p.evaluate(() => (G.msgs || []).find(m => m.hint)?.text || null); await p.waitForTimeout(100); }
    const r = await p.evaluate(k => { const c = DATA.COUNTRIES.find(c => c.key === k); return { want: c.lang, lang: I18N.lang, expect: I18N.t('x.keysShort', null, c.lang), en: I18N.t('x.keysShort', null, 'en') }; }, key);
    const ok = hint === r.expect && r.lang === r.want; if (!ok) fail++;
    out.push({ match: n + 1, key, want: r.want, uiLang: r.lang, hint: (hint || '').slice(0, 50), ok });
    await p.evaluate(() => { G.scene = 'result'; }); await p.waitForTimeout(300);
  }
  console.log(JSON.stringify(out, null, 1)); console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
