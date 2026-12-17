// B2-016 (GDD 5-1-5 사용자 확정 12-17 "둘 다 멈춤"): Esc 일시정지 = 장수·시간·대시 충전·AI 다 멈춤, 풀면 다시 감 — AI전·팀 AI전·온라인 모두.
// 온라인 상대가 'pause'를 보내면 내 화면도 멈추고 pause.oppPaused 문구 (넷코드 전이라 메시지를 흉내 내요).
// + 다른 사람 카드 차례 화면에 item.oppPicking 문구. 사용: G2=http://localhost:PORT node pausefreeze.js
const { chromium } = require('playwright');
const G2 = process.env.G2 || 'http://localhost:8080', SHOTS = process.env.SHOTS || __dirname + '/../캡처-v91';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 160)));
  await p.goto(G2 + '/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { localStorage.setItem('aw.langNoticeDone', '1'); G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
  const toFight = async () => { for (let i = 0; i < 400; i++) { const s = await p.evaluate(() => G.scene === 'map' ? 'map' : (G.scene === 'play' && G.run.phase === 'fight' ? 'f' : '')); if (s === 'f') return; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(150); } throw 'no fight'; };
  await toFight(); await p.waitForTimeout(1500);
  const snap = () => p.evaluate(() => { const a = G.fighters[1]; return { mode: G.run.mode, roundT: +G.run.roundT.toFixed(2), ax: Math.round(a.x), ay: Math.round(a.y), paused: !!G.paused, dashRefill: +(G.hero.dashRefill || 0).toFixed(2), frozen: G.dbgFrozen() }; });
  const res = [];
  const check = async (name, wantFreeze) => {
    await p.evaluate(() => { G.hero.dashCharges = 0; G.hero.dashRefill = 0; });
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); const s0 = await snap(); await p.waitForTimeout(3000); const s1 = await snap();
    await p.keyboard.press('Escape'); await p.waitForTimeout(1500); const s2 = await snap();
    const still = s0.roundT === s1.roundT && s0.ax === s1.ax && s0.ay === s1.ay && s0.dashRefill === s1.dashRefill;
    const ok = s0.paused && s1.paused && !s2.paused && s2.roundT > s1.roundT && (wantFreeze ? still && s1.frozen && !s2.frozen : s1.roundT > s0.roundT && !s1.frozen);
    res.push([name, ok, { s0, s1, s2 }]);
  };
  await check('1대1 AI전 멈춤', true);
  await p.evaluate(() => { G.run.mode = 'online'; }); await check('온라인 내 일시정지도 멈춤', true);
  {   // 온라인 상대 일시정지 흉내: G.online 가짜(보내기 없음) + 'pause' 메시지
    await toFight();
    await p.evaluate(() => { G.online = { kind: 'quick', state: 'found', me: {}, them: {}, ping: null }; G.run.mode = 'online'; G.dbgOnlineMsg(JSON.stringify({ t: 'pause', on: true })); });
    const a = await snap(); await p.waitForTimeout(2000); const b2 = await snap(); await p.screenshot({ path: `${SHOTS}/opp-paused-ko.png` });
    const txt = await p.evaluate(() => ({ ko: I18N.t('pause.oppPaused'), en: I18N.t('pause.oppPaused', null, 'en'), n: I18N.available().filter(l => I18N.t('pause.oppPaused', null, l) !== 'pause.oppPaused').length }));
    await p.evaluate(() => G.dbgOnlineMsg(JSON.stringify({ t: 'pause', on: false }))); await p.waitForTimeout(1500); const c = await snap();
    res.push(['온라인 상대 일시정지 = 내 화면도 멈춤', a.frozen && b2.frozen && a.roundT === b2.roundT && a.ax === b2.ax && !b2.paused && !c.frozen && c.roundT > b2.roundT && /일시정지/.test(txt.ko) && txt.n === 20, { a, b2, c, txt }]);
    await p.evaluate(() => { G.online = null; G.run.mode = 'ai'; });
  }
  // 상대 카드 차례 문구 (온라인 대비 — 지금은 상대를 손으로 고르는 장수로 꾸며서)
  await toFight();
  await p.evaluate(() => { for (const f of G.fighters) f.hp = f.maxHp; const o = G.fighters[1]; G.itemPick = { owner: o, m: 1, cards: [], ordinal: 0, rerolled: false, timeLeft: 30, age: 0, flipT: null }; });
  await p.waitForTimeout(800); await p.screenshot({ path: `${SHOTS}/opp-picking-ko.png` });
  const ko = await p.evaluate(() => ({ t: I18N.t('item.oppPicking'), lang: I18N.lang, frozen: G.dbgFrozen(), phase: G.run.phase, scene: G.scene, pick: !!G.itemPick, timer: G.cardTimerShown?.text })), en = await p.evaluate(() => ({ t: I18N.t('item.oppPicking', null, 'en'), n: I18N.available().filter(l => I18N.t('item.oppPicking', null, l) !== I18N.t('item.oppPicking', null, 'en') || l === 'en').length }));
  res.push(['상대 차례 문구', /상대가 카드/.test(ko.t) && /Opponent/.test(en.t) && en.n === 20 && ko.frozen && /남은 시간 (29|30)초/.test(ko.timer), { ko, en }]);
  await p.evaluate(() => { G.itemPick = null; });
  // 팀 AI전 2대2
  await p.goto(G2 + '/web/'); await p.waitForFunction(() => window.G && G.scene === 'title', null, { timeout: 120000 });
  await p.evaluate(() => { G.setup = { mode: 'teamAi', size: 2, style: 'sim' }; G.scene = 'select'; G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'japan'); }); await p.keyboard.press('Enter');
  await toFight(); await p.waitForTimeout(1500); await check('2대2 팀 AI전 멈춤', true);
  for (const [n, ok, d] of res) console.log(ok ? 'PASS' : 'FAIL', n, ok ? '' : JSON.stringify(d));
  console.log('errors', errs.length, errs.slice(0, 3)); console.log(res.every(r => r[1]) && !errs.length ? 'ALL PASS' : 'SOME FAIL');
  await b.close();
})();
