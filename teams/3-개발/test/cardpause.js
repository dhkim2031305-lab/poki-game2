// v91 카드 고르는 동안 싸움 멈춤 + 30초 (GDD M-9, 사용자 2026-12-16 "둘다 멈춤"·"카드 선택할 때 시간초 30초로 바꿔", QA B2-006, EDD2-15)
//   A. 녹화 모드(?rec=1, G.rec.step으로 프레임 고정): 카드가 열리면 장수 위치·체력·라운드 시간·점령 시계·화폐 시계·탄이 그대로 · 30초 · 다시 뽑기 30초 다시 · 시간 지나면 1장 자동 · 두 사람 동시 먹기 차례로
//   B. 보통 화면: 모래시계 그림 + "남은 시간 {n}초"(ko·en) · 마지막 5초 빨강 그림 · 숫자 키로 고르면 다시 움직임 · 캡처
// 사용: G2=http://localhost:8098 node cardpause.js [캡처폴더=../캡처-v91]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.argv[2] || path.join(__dirname, '..', '캡처-v91'), G2 = process.env.G2 || 'http://localhost:8080';
fs.mkdirSync(SHOTS, { recursive: true });
const chk = {}, info = {};
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
async function open(b, q) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
  await p.addInitScript(() => { try { localStorage.setItem('aw.langNoticeDone', 'true'); } catch {} });
  await p.goto(G2 + '/web/?flat=1&video=0' + q);
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await p.keyboard.press('Enter');
  for (let i = 0; i < 100; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  return p;
}
const snap = () => {   // 싸움 상태 한 장 (멈춤 비교용)
  const r = G.run, R = v => Math.round(v * 1000) / 1000;
  return { roundT: R(r.roundT), activeT: R(r.activeT), combatT: R(G.combatT), t: R(G.t), coin: R(r.coin.spawn), stallAt: r.stallAt, idleT: R(r.idleT),
    f: G.fighters.map(f => [R(f.x), R(f.y), R(f.hp), R(f.zoneLeft ?? -1), R(f.dashRefill || 0), R(f.meleeCd || 0)]),
    shots: (G.shots || []).map(s => [R(s.x), R(s.y)]), fx: G.fx.map(e => R(e.t)).slice(0, 20) };
};
(async () => {
  const b = await chromium.launch({ args: ARGS });
  // ---------- A. 녹화 모드 (프레임 고정) ----------
  let p = await open(b, '&rec=1');
  const step = (n, dt = 1 / 30) => p.evaluate(([n, dt]) => { for (let i = 0; i < n; i++) G.rec.step(dt); }, [n, dt]);
  for (let i = 0; i < 300; i++) { const ph = await p.evaluate(() => { G.rec.step(.25); return G.run?.phase; }); if (ph === 'fight') break; }
  // 점령 원이 켜지고(10초) 내가 원 밖에서 시계가 줄어드는 중 + AI는 움직이게 둬요
  for (let i = 0; i < 200; i++) { const on = await p.evaluate(() => { for (let k = 0; k < 15; k++) { G.rec.step(1 / 30); for (const f of G.fighters) f.hp = f.maxHp = 1e6; } return G.run.roundT > 12.5; }); if (on) break; }
  await p.evaluate(() => { const c = G.dbgZoneC(), h = G.hero; h.x = c.x + c.r + 80; h.y = c.y; });
  await step(10);
  info.before = await p.evaluate(() => ({ zoneLeft: G.hero.zoneLeft, zoneOn: G.run.zoneOnRound === G.run.round }));
  // AI가 쏜 탄 하나 (멈춤 동안 그대로인지)
  await p.evaluate(() => { const h = G.hero; G.items.push({ spawn: G.run.roundT, ordinal: 901, x: h.x, y: h.y, cur: DATA.CURRENCY_ORDER[2] }); });
  await step(1);
  info.open = await p.evaluate(() => ({ pick: !!G.itemPick, owner: G.itemPick?.owner === G.hero, left: G.itemPick?.timeLeft, frozen: G.dbgFrozen() }));
  chk.opens = info.open.pick && info.open.owner && info.open.frozen;
  chk.time30 = Math.abs(info.open.left - 30) < .05;
  const s0 = await p.evaluate(snap);
  await step(5, 1);   // 5초 (한 번에 1초씩 — 그리기는 5번)
  const s1 = await p.evaluate(snap);
  const same = (a, c) => JSON.stringify(a) === JSON.stringify(c);
  chk.frozenFighters = same(s0.f, s1.f); chk.frozenRound = s0.roundT === s1.roundT && s0.activeT === s1.activeT && s0.combatT === s1.combatT && s0.t === s1.t;
  chk.frozenCoinClock = s0.coin === s1.coin && s0.stallAt === s1.stallAt; chk.frozenZone = same(s0.f.map(x => x[3]), s1.f.map(x => x[3])) && info.before.zoneOn;
  chk.frozenShotsFx = same(s0.shots, s1.shots) && same(s0.fx, s1.fx);
  chk.frozenIdle = s0.idleT === s1.idleT;
  info.after5 = await p.evaluate(() => +G.itemPick.timeLeft.toFixed(2));
  chk.counts = Math.abs(info.after5 - 25) < .1;
  // 다시 뽑기 → 30초 처음부터 (0.2초 뒤집는 동안은 안 줄어요)
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r' })));
  info.reroll = await p.evaluate(() => ({ rerolled: G.itemPick.rerolled, left: G.itemPick.timeLeft }));
  chk.reroll30 = info.reroll.rerolled && Math.abs(info.reroll.left - 30) < .05;
  await step(30);
  info.rerollAfter1 = await p.evaluate(() => +G.itemPick.timeLeft.toFixed(2));
  chk.rerollCounts = info.rerollAfter1 > 29.1 && info.rerollAfter1 < 29.25;   // 1초 - 뒤집는 0.2초 = 0.8초만 줄어요 (게임 1과 같음)
  // 다시 뽑기는 한 번만
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyR', key: 'r' })));
  chk.rerollOnce = await p.evaluate(t => Math.abs(G.itemPick.timeLeft - t) < .01, info.rerollAfter1);   // 두 번째 R은 아무 일 없음 (30초로 안 돌아가요)
  // 일시정지 메뉴가 열리면 카드 시계도 멈춰요 [제안]
  await p.evaluate(() => G.dbgAction('pause')); await step(60);
  info.pauseLeft = await p.evaluate(() => +G.itemPick.timeLeft.toFixed(2));
  chk.pauseHolds = Math.abs(info.pauseLeft - info.rerollAfter1) < .05;
  await p.evaluate(() => G.dbgAction('resume'));
  // 시간이 지나면 무작위 1장 → 다시 움직여요
  const cards0 = await p.evaluate(() => Object.values(G.hero.itemCards).reduce((a, n) => a + n, 0));
  await step(30, 1);
  info.auto = await p.evaluate(() => ({ pick: !!G.itemPick, frozen: G.dbgFrozen(), cards: Object.values(G.hero.itemCards).reduce((a, n) => a + n, 0) }));
  chk.autoPick = !info.auto.pick && !info.auto.frozen && info.auto.cards === cards0 + 1;
  const s2 = await p.evaluate(snap); await step(30); const s3 = await p.evaluate(snap);
  chk.resumes = s3.roundT > s2.roundT + .9 && !same(s2.f.map(x => x[3]), s3.f.map(x => x[3]));
  // AI가 먹으면 바로 골라요 (멈추지 않음)
  await p.evaluate(() => { const a = G.fighters[1]; G.items.push({ spawn: G.run.roundT, ordinal: 902, x: a.x, y: a.y, cur: DATA.CURRENCY_ORDER[0] }); G.__aiCards = Object.values(a.itemCards).reduce((s, n) => s + n, 0); });
  await step(2);
  info.ai = await p.evaluate(() => ({ pick: !!G.itemPick, gained: Object.values(G.fighters[1].itemCards).reduce((s, n) => s + n, 0) - G.__aiCards }));
  chk.aiNoFreeze = !info.ai.pick && info.ai.gained === 1;
  // 두 사람이 같은 때 먹으면 차례로 (상대를 온라인 사람처럼 'remote'로)
  await p.evaluate(() => { const [h, a] = G.fighters; a.ctrl = 'remote'; a.cmd = { ...a.cmd, mx: 0, my: 0, melee: false, ranged: false, acts: [] };
    G.items.push({ spawn: G.run.roundT, ordinal: 903, x: h.x, y: h.y, cur: DATA.CURRENCY_ORDER[0] }, { spawn: G.run.roundT, ordinal: 904, x: a.x, y: a.y, cur: DATA.CURRENCY_ORDER[1] }); });
  await step(1);
  info.q1 = await p.evaluate(() => ({ owner: G.fighters.indexOf(G.itemPick?.owner), queue: (G.itemQueue || []).map(q => G.fighters.indexOf(q.owner)), frozen: G.dbgFrozen() }));
  chk.queue = info.q1.frozen && info.q1.owner === 0 && info.q1.queue.join() === '1';
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1' })));
  await step(1);
  info.q2 = await p.evaluate(() => ({ owner: G.fighters.indexOf(G.itemPick?.owner), left: G.itemPick?.timeLeft, frozen: G.dbgFrozen() }));
  chk.queueNext = info.q2.frozen && info.q2.owner === 1 && info.q2.left > 29.9;
  // 다른 사람 차례에는 내가 1·2·3을 눌러도 못 골라요
  await p.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2' })));
  chk.queueNotMine = await p.evaluate(() => G.fighters.indexOf(G.itemPick?.owner) === 1);
  await step(31, 1);
  chk.queueDone = await p.evaluate(() => !G.itemPick && !G.dbgFrozen() && !(G.itemQueue || []).length);
  await p.evaluate(() => { G.fighters[1].ctrl = 'ai'; });
  info.errsA = p.errs.slice(0, 5); chk.errorsA = !p.errs.length;
  await p.close();
  // ---------- B. 보통 화면: 그림·문구 (ko·en) ----------
  p = await open(b, '');
  for (let i = 0; i < 200; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; await p.waitForTimeout(150); }
  await p.evaluate(() => { G.dbgFreezeAi = true; for (const f of G.fighters) f.hp = f.maxHp = 1e6; G.run.idleT = 0; });
  for (const lang of ['ko', 'en']) {
    await p.evaluate(l => { G.dbgAction('lang:' + l); const h = G.hero; G.items.push({ spawn: G.run.roundT, ordinal: 910 + l.length, x: h.x, y: h.y, cur: DATA.CURRENCY_ORDER[3] }); }, lang);
    for (let i = 0; i < 40 && !(await p.evaluate(() => !!G.cardTimerShown && !!G.itemPick)); i++) await p.waitForTimeout(100);
    await p.waitForTimeout(500);
    info['shown_' + lang] = await p.evaluate(() => ({ ...G.cardTimerShown, want: I18N.t('item.timeLeft', { n: G.cardTimerShown.n }) }));
    const S = info['shown_' + lang];
    chk['text_' + lang] = S.text === S.want && (lang === 'ko' ? /^남은 시간 \d+초$/.test(S.text) : /^\d+s left$/.test(S.text)) && !S.warn && /^extra\/card-timer(-256)?$/.test(S.icon);
    await p.screenshot({ path: path.join(SHOTS, `cardpause-${lang}.png`) });
    // 마지막 5초: 빨간 모래시계
    await p.evaluate(() => { G.itemPick.timeLeft = 4.5; }); await p.waitForTimeout(300);
    info['warn_' + lang] = await p.evaluate(() => ({ ...G.cardTimerShown }));
    chk['warn_' + lang] = info['warn_' + lang].warn && /card-timer-red/.test(info['warn_' + lang].icon);
    if (lang === 'ko') await p.screenshot({ path: path.join(SHOTS, 'cardpause-ko-red.png') });
    await p.keyboard.press('Digit1'); await p.waitForTimeout(400);
    chk['picked_' + lang] = await p.evaluate(() => !G.itemPick && !G.dbgFrozen());
  }
  info.langs = await p.evaluate(() => I18N.available().filter(l => I18N.t('item.timeLeft', { n: 7 }, l) !== 'item.timeLeft' && I18N.t('item.timeLeft', { n: 7 }, l).includes('7')).length);
  chk.langs20 = info.langs === 20;
  info.errsB = p.errs.slice(0, 5); chk.errorsB = !p.errs.length;
  console.log(JSON.stringify(info, null, 1));
  console.log(JSON.stringify(chk));
  console.log(Object.values(chk).every(Boolean) ? 'PASS' : 'FAIL ' + Object.keys(chk).filter(k => !chk[k]).join(','));
  await b.close();
})();
