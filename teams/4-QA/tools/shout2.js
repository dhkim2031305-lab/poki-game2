// B2-013 확인: 두 장수가 같은 때 외치면 말풍선이 겹치지 않는지 — 두 장수를 가까이 두고 외침 두 개를 한 번에 넣어 캡처·상자 겹침 재기
// 사용: npm run dev 켠 채  NODE_PATH=$(npm root -g) node teams/4-QA/tools/shout2.js <캡처폴더> [나라=japan]
const { chromium } = require('playwright'); const [OUT, KEY = 'japan'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('http://localhost:8080/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 90000 });
  await p.evaluate(k => { G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, KEY); await p.keyboard.press('Enter');
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await p.waitForTimeout(150); }
  const res = [];
  for (const gap of [0, 60]) {
    await p.evaluate(gap => { G.dbgFreezeAi = true; const [a, c] = G.fighters; c.x = a.x + gap; c.y = a.y; G.msgs = G.msgs.filter(m => !m.shout);
      for (const f of G.fighters) G.msgs.push({ text: f.country.native + '! 외침 겹침 시험 문장입니다', t: 3, life0: 3, shout: true, owner: f }); }, gap);
    await p.waitForTimeout(700);
    if (OUT) await p.screenshot({ path: `${OUT}/shout2-gap${gap}.png` });
    res.push({ gap });
  }
  console.log(JSON.stringify(res)); await b.close();
})();
