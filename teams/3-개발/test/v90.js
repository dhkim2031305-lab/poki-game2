// v90 확인 (EDD2-15): ① 효과음·스킬음 파일 연결 ② 외침 = 게임 1 최신(2번 명대사) ③ 나라 이름 20개 언어 ④ 언어 안내 — 그리고 한국 → 일본 연속 판(lang2)
//   소리는 헤드리스라 귀로 못 들어서 ?sndlog=1(audio.js가 실제로 튼 소리 기록 AUDIO.dbgLog)과 window.SOUND_PATHS·SHOUT_PATHS 크기로 봐요
// 사용: G2=http://localhost:8095 node v90.js [캡처폴더=.]
const { chromium } = require('playwright');
const SHOTS = process.argv[2] || require('path').join(__dirname, '..', '캡처-v90'),   // 캡처 기본 자리 = 캡처-v90 (QA 12-17: 저장소 맨 위에 쓰이던 것)
      BASE = (process.env.G2 || 'http://localhost:8080') + '/web/?flat=1&ailv=1&sndlog=1';
const chk = {}, info = {};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], miss = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('response', r => { if (r.status() >= 400 && /\/sound\//.test(r.url())) miss.push(r.status() + ' ' + r.url().replace(/^.*\/assets\//, '')); });
  const wait = ms => p.waitForTimeout(ms);
  const log = () => p.evaluate(() => (AUDIO.dbgLog || []).splice(0));
  await p.goto(BASE);
  for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await wait(200); }
  info.paths = await p.evaluate(() => ({ skill: window.SOUND_PATHS?.size, shout: window.SHOUT_PATHS?.size }));
  chk.paths = info.paths.skill === 205 && info.paths.shout === 90;
  await p.mouse.click(640, 400); await wait(600);
  for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await wait(400); }
  // ④-① 장수 고르기: 영어 안내 줄 (Language 안 고름 · 첫 판 전)
  chk.selNotice = await p.evaluate(() => G.dbgSound().langNotice && I18N.lang === 'en');
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'lithuania'); }); await wait(300);
  await p.screenshot({ path: SHOTS + '/v90-select-notice-lithuania.png' });   // 긴 이름 + 국기 안 겹침 (영어 화면)
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'korea'); }); await wait(200);
  await p.keyboard.press('Enter');
  const toFight = async () => { for (let i = 0; i < 300; i++) { if (await p.evaluate(() => G.scene === 'play' && G.run.phase === 'fight')) break; if (await p.evaluate(() => G.scene === 'map')) await p.keyboard.press('Enter'); await wait(150); } };
  await toFight(); await wait(300);
  // ④-② 첫 판: 그 나라 말 3초 알림 한 번 + 저장
  info.toast = await p.evaluate(() => { const m = G.msgs.find(x => x.note && x.kind === 'lang'); return m && { text: m.text, t: m.t }; });
  chk.langToast = !!info.toast && info.toast.text === (await p.evaluate(() => I18N.t('lang.notice.change', null, 'ko'))) && info.toast.t > 1.2;   // (3초 알림 — 느린 클라우드에선 싸움 시작을 알아채기까지 1초 넘게 걸려서 남은 시간을 넉넉히 봐요)
  chk.langSaved = await p.evaluate(() => !G.dbgSound().langNotice);
  await p.screenshot({ path: SHOTS + '/v90-korea-lang-toast.png' });
  // ① 효과음 파일 받기 (첫 전투 뒤)
  for (let i = 0; i < 60 && (await p.evaluate(() => G.dbgSound().sfxReady)) < 24; i++) await wait(250);
  info.sfxReady = await p.evaluate(() => G.dbgSound().sfxReady); chk.sfxReady = info.sfxReady === 24;   // 22 + 대시·점프 (디자인 12-17)
  info.ctx = await p.evaluate(() => AUDIO.musicKey());
  await p.evaluate(() => { G.dbgFreezeAi = true; DATA.DUEL.zone = null; G.__keep = setInterval(() => { if (!G.run || G.scene !== 'play') return; G.run.idleT = 0; for (const f of G.fighters) if (!f.__ko) { f.hp = f.maxHp = 1e6; } }, 100); });
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgProtected(0) || G.dbgProtected(1) || !!G.hero.cast)); i++) await wait(250);
  await log();
  // ① 내 스킬 1 (한국 1: cast·burst·hit·loop 파일 모두 있음) + 외침 목소리
  await p.evaluate(() => { const a = G.fighters[1], h = G.fighters[0]; a.x = h.x + 120; a.y = h.y; G.dbgSkill(0, 1, { x: a.x, y: a.y }); });
  await wait(700);
  info.loopsMid = await p.evaluate(() => G.dbgSound().loops);
  info.shout1 = await p.evaluate(() => { const m = G.msgs.find(x => x.shout && x.owner === G.fighters[0]); return m && { text: m.text, sub: m.sub }; });
  await wait(3500);
  let L = await log(); info.s1 = L;
  const has = (k, re) => L.some(([a, v]) => a === k && re.test(v));
  chk.s1cast = has('once', /sound\/skill\/korea-1-cast\.mp3$/);
  chk.s1hit = has('once', /sound\/skill\/korea-1-(hit|burst)\.mp3$/);
  chk.s1loop = has('loop', /sound\/skill\/korea-1-loop\.mp3$/) && info.loopsMid.includes('korea-1');
  chk.s1voice = has('voice', /sound\/shout\/15-korea-1\.mp3$/);
  chk.s1shout = info.shout1 && info.shout1.text === (await p.evaluate(() => DATA.COUNTRIES.find(c => c.key === 'korea').skill.shout)) && info.shout1.sub === (await p.evaluate(() => I18N.t('skill.name.15')));
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgSound().loops.length)); i++) await wait(250);
  chk.loopStops = (await p.evaluate(() => G.dbgSound().loops.length)) === 0;
  // ② 내 스킬 2 = 명대사 (한국 화면이면 작은 글자 = 스킬 이름) · 목소리 -2q 없음 → 조용히 (404 없음)
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgProtected(0) || !!G.hero.cast || !!G.hero.dash)); i++) await wait(250);
  await p.evaluate(() => { const a = G.fighters[1], h = G.fighters[0]; G.dbgSkill(0, 2, { x: a.x, y: a.y }); });
  await wait(400);
  info.shout2 = await p.evaluate(() => { const m = G.msgs.find(x => x.shout && x.owner === G.fighters[0]); return m && { text: m.text, sub: m.sub }; });
  await p.screenshot({ path: SHOTS + '/v90-korea-shout2.png' });
  chk.s2famous = info.shout2 && info.shout2.text === '필사즉생 필생즉사!' && info.shout2.sub === (await p.evaluate(() => I18N.t('skill2.name.15')));
  await wait(3000); L = await log(); info.s2 = L;
  chk.s2cast = L.some(([a, v]) => a === 'once' && /korea-2-cast/.test(v)) || !(await p.evaluate(() => SOUND_PATHS.has('sound/skill/korea-2-cast.mp3')));
  chk.s2noOldVoice = !L.some(([a, v]) => a === 'voice' && /15-korea-2\.mp3$/.test(v));
  // ① 상대(AI) 스킬도 소리 · 말풍선은 그 장수에게
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgProtected(1) || !!G.fighters[1].cast || !!G.fighters[1].dash)); i++) await wait(250);
  info.ai = await p.evaluate(() => G.fighters[1].country.key);
  await p.evaluate(() => { const h = G.fighters[0]; G.fighters[1].cmd.aimX = h.x; G.fighters[1].cmd.aimY = h.y; G.dbgSkill(1, 1, { x: h.x, y: h.y }); });
  await wait(300);
  info.aiShout = await p.evaluate(() => { const m = G.msgs.find(x => x.shout && x.owner === G.fighters[1]); return m && { text: m.text, sub: m.sub }; });
  await wait(2500); L = await log(); info.aiLog = L;
  const aiCast = await p.evaluate(k => SOUND_PATHS.has(`sound/skill/${k}-1-cast.mp3`) || SOUND_PATHS.has(`sound/skill/${k}-1-loop.mp3`), info.ai);
  chk.aiSound = !aiCast || L.some(([a, v]) => (a === 'once' || a === 'loop') && v.includes('/' + info.ai + '-1-'));
  chk.aiVoice = L.some(([a, v]) => a === 'voice' && v.includes('-' + info.ai + '-1.mp3'));
  chk.aiBubble = !!info.aiShout;
  // ① 카드 3장 등장 = 게임 1 cardDeal (카드마다 한 번)
  await log();
  await p.evaluate(() => { const h = G.fighters[0]; G.items.push({ spawn: G.run.roundT, ordinal: 999, x: h.x, y: h.y, cur: DATA.CURRENCY_ORDER[0] }); }); await wait(900);
  info.pick = await p.evaluate(() => G.itemPick?.cards?.length ?? 0);
  L = await log(); chk.cardDeal = info.pick > 0 && L.filter(([a, v]) => a === 'play' && v === 'cardDeal').length === info.pick;
  await p.evaluate(() => G.dbgAction('boost:0')); await wait(400);
  // ① 대전 소리: 대시 · 대시 다시 준비 · 쓰러짐
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgProtected(0) || !!G.hero.cast || !!G.hero.dash)); i++) await wait(250);
  await p.evaluate(() => G.dbgAct({ k: 'dash', x: 1, y: 0 })); await wait(5000);
  L = await log(); chk.dash = L.some(([a, v]) => a === 'play' && v === 'dash'); chk.dashReady = L.some(([a, v]) => a === 'play' && v === 'dashReady');
  await p.evaluate(() => G.dbgAct({ k: 'jump' })); await wait(800); L = await log(); chk.jump = L.some(([a, v]) => a === 'play' && v === 'jump');   // 점프 = sfx/jump (디자인 12-17)
  await p.evaluate(() => { const a = G.fighters[1]; a.__ko = true; a.hp = 0; }); await wait(800);
  L = await log(); chk.ko = L.some(([a, v]) => a === 'play' && v === 'ko');
  // ③·lang2: 한국 경기를 끝내고 일본으로 다시
  await p.evaluate(() => { clearInterval(G.__keep); G.__win = setInterval(() => { if (G.scene === 'play' && G.run?.phase === 'fight') { const a = G.fighters.find(f => f.team === 'B' && !f.dead); if (a) a.hp = 0; } }, 300); });
  for (let i = 0; i < 200 && !(await p.evaluate(() => G.scene === 'result')); i++) await wait(250);
  info.resultLang = await p.evaluate(() => I18N.lang);
  await p.screenshot({ path: SHOTS + '/v90-korea-result.png' });
  await p.evaluate(() => { clearInterval(G.__win); G.dbgAction('quit'); }); await wait(800);
  for (let i = 0; i < 20 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await wait(400); }
  chk.selNoNotice = await p.evaluate(() => G.scene === 'select' && !G.dbgSound().langNotice);
  await p.evaluate(() => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === 'japan'); }); await p.keyboard.press('Enter');
  await toFight(); await wait(300);
  info.ja = await p.evaluate(() => {
    const hint = G.msgs.find(m => m.hint), me = G.fighters[0];
    return { lang: I18N.lang, hint: hint?.text, hintWant: I18N.t('x.keysShort', null, 'ja'), name: I18N.countryName(me.country), toast: !!G.msgs.find(m => m.note && m.kind === 'lang') };
  });
  chk.jaLang = info.ja.lang === 'ja' && info.ja.hint === info.ja.hintWant && info.ja.name === '日本' && !info.ja.toast;
  await p.screenshot({ path: SHOTS + '/v90-japan-start.png' });
  await p.evaluate(() => { G.dbgFreezeAi = true; G.__keep = setInterval(() => { if (!G.run || G.scene !== 'play') return; G.run.idleT = 0; for (const f of G.fighters) f.hp = f.maxHp = 1e6; }, 100); });
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgProtected(0) || !!G.hero.cast)); i++) await wait(250);
  await log();
  await p.evaluate(() => { const a = G.fighters[1]; G.dbgSkill(0, 1, { x: a.x, y: a.y }); }); await wait(300);
  info.jaShout1 = await p.evaluate(() => { const m = G.msgs.find(x => x.shout && x.owner === G.fighters[0]); return m && { text: m.text, sub: m.sub }; });
  chk.jaShout1 = !!info.jaShout1 && info.jaShout1.sub === (await p.evaluate(() => I18N.t('skill.name.21', null, 'ja')));
  await wait(3000);
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgProtected(0) || !!G.hero.cast || !!G.hero.dash)); i++) await wait(250);
  await p.evaluate(() => { const a = G.fighters[1]; G.dbgSkill(0, 2, { x: a.x, y: a.y }); }); await wait(300);
  info.jaShout2 = await p.evaluate(() => { const m = G.msgs.find(x => x.shout && x.owner === G.fighters[0]); return m && { text: m.text, sub: m.sub }; });
  chk.jaShout2 = !!info.jaShout2 && info.jaShout2.text === '我、事において後悔をせず！' && info.jaShout2.sub === (await p.evaluate(() => I18N.t('skill2.name.21', null, 'ja')));
  await p.screenshot({ path: SHOTS + '/v90-japan-shout2.png' });
  L = await log(); info.jaLog = L; chk.jaSound = L.some(([a, v]) => a === 'voice' && /21-japan-1\.mp3$/.test(v));
  // 화면 언어를 영어로 고르면: 명대사 아래 작은 글자 = 뜻(영어)
  await wait(3200);
  for (let i = 0; i < 40 && (await p.evaluate(() => G.dbgProtected(0) || !!G.hero.cast || !!G.hero.dash)); i++) await wait(250);
  await p.evaluate(() => { G.dbgAction('lang:en'); const a = G.fighters[1]; G.fighters[0].skillsLeft[2] = 5; G.dbgSkill(0, 2, { x: a.x, y: a.y }); }); await wait(300);
  info.enShout2 = await p.evaluate(() => { const m = G.msgs.find(x => x.shout && x.owner === G.fighters[0]); return m && { text: m.text, sub: m.sub, lang: I18N.lang }; });
  chk.enSub = !!info.enShout2 && info.enShout2.sub === (await p.evaluate(() => I18N.t('skill2.shout.sub.21', null, 'en')));
  await p.screenshot({ path: SHOTS + '/v90-japan-shout2-en.png' });
  // QA B2-013: 두 장수가 거의 같은 때 외치면 말풍선이 겹치지 않아요 (붙어 서서 동시에 스킬 1)
  await wait(3200);
  for (let i = 0; i < 40 && (await p.evaluate(() => G.fighters.some(f => G.dbgProtected(G.fighters.indexOf(f)) || f.cast || f.dash))); i++) await wait(250);
  await p.evaluate(() => { const [h, a] = G.fighters; a.x = h.x + 40; a.y = h.y; h.skillsLeft[1] = a.skillsLeft[1] = 5; G.dbgSkill(0, 1, { x: a.x, y: a.y }); G.dbgSkill(1, 1, { x: h.x, y: h.y }); });
  await wait(250);
  info.shoutBoxes = await p.evaluate(() => ({ n: G.msgs.filter(m => m.shout).length, boxes: G.dbgSound().shouts.map(b => [b.x0, b.y0, b.x1, b.y1].map(Math.round)) }));
  const ov = (a, c) => a[0] < c[2] && a[2] > c[0] && a[1] < c[3] && a[3] > c[1];
  const bx = info.shoutBoxes.boxes;
  chk.b2013 = info.shoutBoxes.n === 2 && bx.length === 2 && !ov(bx[0], bx[1]);
  await p.screenshot({ path: SHOTS + '/v90-B2-013-shout-stack.png' });
  info.miss = [...new Set(miss)]; chk.no404 = !miss.length;
  chk.errors = !errs.length; info.errs = [...new Set(errs)].slice(0, 5);
  console.log(JSON.stringify(info, (k, v) => (Array.isArray(v) && v.length > 14 && Array.isArray(v[0]) ? v.slice(0, 14).map(x => x.join(':')) : v), 1));
  console.log(JSON.stringify(chk));
  console.log(Object.values(chk).every(Boolean) ? 'PASS' : 'FAIL ' + Object.keys(chk).filter(k => !chk[k]).join(','));
  await b.close();
})();
