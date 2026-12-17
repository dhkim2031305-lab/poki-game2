// v91 ④⑤ (사용자 확정 12-17, 게임 1 EDDIE-119 · G2 GDD 1-C 66287b4)
//   ④ 명대사 07 오스트리아 "Der edle Ritter!" · 24 헝가리 "Én vagyok a molnárlegény!" (실존 인물 이름 빼기) · 뜻 글자 ko·en (다른 언어는 영어로)
//      09 독일·20 뉴질랜드(거친 말)는 스팀판만 — 웹판은 예전 2번 외침·목소리(2), ?roughshout=1(웹 점검) = 명대사·목소리(2q)
//   ⑤ 판타지 안내 한 줄 [제안·임시]: 미리보기(__AW_PREVIEW__)·?fantasy=1에서만 장수 고르기 맨 아래 — 보통 웹판엔 안 나와요
// 사용: G2=http://localhost:8098 node shoutfix.js [캡처폴더=../캡처-v91]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.argv[2] || path.join(__dirname, '..', '캡처-v91'), G2 = process.env.G2 || 'http://localhost:8080';
fs.mkdirSync(SHOTS, { recursive: true });
const chk = {}, info = {};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async q => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
    await p.goto(G2 + '/web/?flat=1&video=0' + q);
    for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    return p;
  };
  let p = await open('');
  info.web = await p.evaluate(() => { const o = {}; for (const l of ['ko', 'en', 'fr']) { G.dbgAction('lang:' + l); o[l] = Object.fromEntries(['austria', 'hungary', 'germany', 'newzealand', 'korea'].map(k => [k, G.dbgShout(k)])); } return o; });
  const W = info.web;
  chk.aut = W.ko.austria.text === 'Der edle Ritter!' && W.ko.austria.sub === '고귀한 기사여!' && W.en.austria.sub === 'Noble knight!' && W.fr.austria.sub === 'Noble knight!' && W.ko.austria.part === '2q';
  chk.hun = W.ko.hungary.text === 'Én vagyok a molnárlegény!' && W.ko.hungary.sub === '내가 맷돌 장사다!' && W.en.hungary.sub === "I am the miller's lad!";
  chk.noNames = !JSON.stringify(W).match(/Eugen|Eugène|Kinizsi/);
  chk.roughWeb = !W.ko.germany.rough && W.ko.germany.part === 2 && W.ko.germany.text !== 'Er kann mich im Arsche lecken!' && W.ko.newzealand.part === 2 && W.ko.newzealand.text !== 'We knocked the bastard off!';
  chk.otherFamous = W.ko.korea.text === '필사즉생 필생즉사!' && W.ko.korea.part === '2q';
  // ⑤ 보통 웹판: 판타지 줄 없음
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => G.dbgAction('lang:ko')); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(SHOTS, 'select-web-no-fantasy.png') });
  info.errsWeb = p.errs; await p.close();
  p = await open('&roughshout=1&fantasy=1');
  info.steam = await p.evaluate(() => ({ de: G.dbgShout('germany'), nz: G.dbgShout('newzealand') }));
  chk.roughSteam = info.steam.de.rough && info.steam.de.text === 'Er kann mich im Arsche lecken!' && info.steam.de.part === '2q' && info.steam.nz.text === 'We knocked the bastard off!';
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  for (const l of ['ko', 'en']) { await p.evaluate(l => G.dbgAction('lang:' + l), l); await p.waitForTimeout(400); await p.screenshot({ path: path.join(SHOTS, `select-fantasy-${l}.png`) }); }
  info.fantasy = await p.evaluate(() => ({ ko: I18N.t('x.fantasy', null, 'ko'), en: I18N.t('x.fantasy', null, 'en'), de: I18N.t('x.fantasy', null, 'de') }));
  chk.fantasyText = /판타지/.test(info.fantasy.ko) && /fantasy/i.test(info.fantasy.en) && info.fantasy.de === info.fantasy.en;
  info.errsSteam = p.errs; chk.errors = !info.errsWeb.length && !p.errs.length;
  console.log(JSON.stringify(info, null, 1));
  console.log(JSON.stringify(chk));
  console.log(Object.values(chk).every(Boolean) ? 'PASS' : 'FAIL ' + Object.keys(chk).filter(k => !chk[k]).join(','));
  await b.close();
})();
