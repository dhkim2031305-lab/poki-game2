// v92 GDD 0-33 스팀판 스킬 끝 정리 (EDITION.skillCleanEnd · 웹 점검 ?rule033=1, EDD2-15 · 게임 1 zero33-설계와 같은 이름) + B2-018 일본1 파도
//   ① 돌진이 끝나면 내리기: 탄 그림·주인공 몸(병사·말·배·수레)·거북선이 돌진 끝 0.2초 안에 없음 (예전 탄 그림 6개 나라: 폴란드1·덴마크1·한국1·오스트리아1·핀란드1·리투아니아1)
//   ②+ 한 몸 시트 9개(게임 1 RIDE_SEQ와 같음: 일본1·체코1·프랑스1·룩셈부르크1·네덜란드1·포르투갈1·스웨덴1·콜롬비아2·튀르키예2): 탄 동안(돌진·탑승 포대) 프레임마다 발밑·장수 판 숨김·옛 몸 그림 없음, 탄 것 끝 0.2초 뒤 없음, 캡처 rule033-ride-<id>.png
//   ② 돌진 그림은 장수와 한 몸 (게임 1 RIDE_SEQ와 같게): 일본1 = japan-1-ride 한 장만, 프레임마다 장수 발밑(같은 x·y), 장수 판 숨김, 칸 0(올라탐)→1~3(달림)→4·5(돌진 끝 0.12초 내려섬), 돌진 끝 0.2초 뒤엔 없음 · fx1·fx2·body 안 그림
//   ③ 스킬 흔적 금지: 스킬 시간(구역·자국·예약·본 그림)이 끝나고 0.2초 뒤 그 스킬 그림·물체 0개 · 구역(장판)·방패 벽은 그 시간 동안은 있음
//   ④ 2대2: 스킬 쓰는 중 쓰러진 장수의 구역·탄 돌진 그림이 0.2초 안에 없음
//   ⑤ 꺼짐(?rule033 없음): 일본1은 예전 그대로 fx1(다른 사람 파도) 길 · 탄 그림 안 받음 · 한국1 거북선이 멈춘 자리에 남음(전·후 비교 캡처)
//   녹화 모드(?rec=1, G.rec.step(1/30))로 프레임을 고정해 재요 · 그린 그림 이름은 G.dbgArtLog(시험용)로 모아요
// 사용: G2=http://localhost:8111 [ONLY=japan] node rule033.js [캡처폴더=../캡처-v92]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.argv[2] || path.join(__dirname, '..', '캡처-v92'), G2 = process.env.G2 || 'http://localhost:8080';
fs.mkdirSync(SHOTS, { recursive: true });
const chk = {}, info = {};
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
const DT = 1 / 30, FADE = .2;
const ONLY = process.env.ONLY || '';   // ONLY=japan = 일본1 한 몸 부분만 (약 3~5분)
async function open(b, key, q = '&rule033=1', team = false) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
  await p.addInitScript(() => { try { localStorage.setItem('aw.langNoticeDone', 'true'); } catch {} });
  await p.goto(G2 + '/web/?rec=1&video=0' + (team ? '' : '&flat=1') + q, { timeout: 180000 });
  for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640, 400); await p.waitForTimeout(600);
  if (team) {
    for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'mode'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
    await p.evaluate(() => { G.setup.size = 2; G.setup.style = 'sim'; });
    await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  }
  for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
  for (let i = 0; i < 150; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  for (let i = 0; i < 400; i++) { const ph = await p.evaluate(() => { G.rec.step(.25); return G.run?.phase; }); if (ph === 'fight') break; }
  for (let i = 0; i < 300; i++) { const ok = await p.evaluate(() => { G.rec.step(1 / 30); return G.rec.ready(); }); if (ok && i > 4) break; }
  return p;
}
// 두 장수를 평평한 가운데에 세우고 AI를 멈춰요 (스킬은 무조건 맞게 상대를 향해)
const setup = p => p.evaluate(() => {
  G.dbgFreezeAi = true; DATA.DUEL.zone = null; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters.find(f => f.team !== h.team);
  const cy = (F.y0 + F.y1) / 2, cx = (F.x0 + F.x1) / 2;
  for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.level = 0; f.high = false; f.platLift = 0; f.react = null; f.inv = 0; }
  h.x = cx - 200; h.y = cy; a.x = cx + 150; a.y = cy; G.run.skillsLeft[1] = G.run.skillsLeft[2] = 9;
  for (let i = 0; i < 120; i++) G.rec.step(1 / 30);   // 지난 스킬이 다 끝나게
});
const camOn = (p, i = 0, zoom = 2) => p.evaluate(([i, zoom]) => { const f = G.fighters[i]; G.cam.auto = false; G.cam.free = true; G.cam.x = f.x + 60; G.cam.y = f.y; G.cam.zoom = zoom; G.cam.shiftX = 0; G.cam.shiftY = .05; G.cam.lift = f.platLift || 0; G.cam.manualAt = 1e12; }, [i, zoom]);
// 스킬 하나 쓰고 프레임마다 기록: 돌진 중인지, 그 스킬 이름 그림, 남은 물체, 끝난 시각
async function runSkill(p, n, { hero = 0, maxT = 12, after = 1, killAt = null, shots = null } = {}) {
  return p.evaluate(async ([n, hero, maxT, after, killAt, DT]) => {
    const h = G.fighters[hero], a = G.fighters.find(f => f.team !== h.team), id = h.country.key + '-' + n;
    G.dbgArtLog = [];
    G.dbgSkill(hero, n, { x: a.x, y: a.y });
    const s = h.heroSkill?.source; if (!s || s.id !== id) return { id, err: 'no cast' };
    const rows = []; let t = 0, endT = null;
    const mine = e => e.name.includes('/' + id + '-') || e.name.endsWith('/' + id) || (id === 'korea-1' && e.name.includes('korea-1-act'));
    for (let f = 1; f <= maxT / DT; f++) {
      if (killAt != null && Math.abs(t - killAt) < DT / 2) h.hp = 0;
      G.dbgArtLog = []; G.rec.step(DT); t = f * DT;
      const log = G.dbgArtLog, left = G.dbgSkillLeft(id, hero);
      const ride = log.filter(e => e.name === 'skill/seq/' + id + '-ride');
      rows.push({ t, dash: h.dash?.source === s || (h.skillBattery?.source === s && !!h.skillBattery.mount()), hx: h.x, hy: h.y,   // dash = 탄 동안 (돌진 또는 탑승 포대)
        ride: ride.map(e => ({ x: e.x, y: e.y, frame: e.frame, size: e.size })),
        heroDrawn: log.some(e => e.name === 'hero/' + h.country.key && Math.abs(e.x - h.x) < .01),
        art: [...new Set(log.filter(mine).map(e => e.name.split('/').pop()))],
        mount: log.some(e => mine(e) && /-(ride|body)(-d\d)?$|korea-1-act/.test(e.name)),
        left: { ...left, fx: left.fx.length, now: undefined, endedAt: undefined },
        ended: s.endedAt != null });
      if (s.endedAt != null && endT == null) endT = t;
      if (endT != null && t - endT >= after) break;
    }
    return { id, rows, endT, hp: h.hp };
  }, [n, hero, maxT, after, killAt, DT]);
}
const sum = o => Object.values(o).reduce((a, v) => a + (typeof v === 'number' ? v : 0), 0);
// ① 돌진 끝 + 0.2초 뒤 탄 그림·주인공 몸 0 · ③ 끝 + 0.2초 뒤 그 스킬 그림·물체 0
function judge(r) {
  const out = { id: r.id };
  if (r.err) return { ...out, err: r.err };
  const dashRows = r.rows.filter(x => x.dash), dashEnd = dashRows.length ? dashRows[dashRows.length - 1].t + DT : null;
  if (dashEnd != null) {
    const late = r.rows.filter(x => x.t > dashEnd + FADE + DT / 2);   // 0.2초(FADE)까지는 사라지는 중이어도 돼요 — 그 뒤 프레임부터 0
    out.dashEnd = +dashEnd.toFixed(2);
    out.mountAfterDash = late.filter(x => x.mount || x.left.bodies).map(x => +x.t.toFixed(2)).slice(0, 3);
    out.mountWhileDash = dashRows.some(x => x.mount);
  }
  out.endT = r.endT && +r.endT.toFixed(2);
  const lateEnd = r.endT == null ? [] : r.rows.filter(x => x.t > r.endT + FADE + DT / 2);
  out.leftAfterEnd = lateEnd.filter(x => x.art.length || sum({ ...x.left, timers: 0 })).map(x => ({ t: +x.t.toFixed(2), art: x.art, left: x.left })).slice(0, 2);
  out.maxZones = Math.max(0, ...r.rows.map(x => x.left.zones)); out.maxMarks = Math.max(0, ...r.rows.map(x => x.left.marks));
  const lastZone = r.rows.filter(x => x.left.zones || x.left.marks || x.left.domes).pop();
  out.zoneUntil = lastZone ? +lastZone.t.toFixed(2) : null;
  out.ok = r.endT != null && !out.leftAfterEnd.length && !(out.mountAfterDash || []).length && (out.zoneUntil == null || out.zoneUntil <= r.endT + 1e-6);
  return out;
}
(async () => {
  const b = await chromium.launch({ args: ARGS });
  const errs = {};
  // ---------- ② 일본1 한 몸 파도 (켬) ----------
  let p = await open(b, 'japan');
  await setup(p); await camOn(p, 0, 1.7);
  // 캡처용으로 먼저 한 번: 시작·가운데·끝 칸
  {
    await p.evaluate(() => { const a = G.fighters[1]; G.dbgArtLog = []; G.dbgSkill(0, 1, { x: a.x, y: a.y }); });
    const seen = {};
    for (let f = 0; f < 40; f++) {
      const r = await p.evaluate(() => { G.dbgArtLog = []; G.rec.step(1 / 30); const e = G.dbgArtLog.find(q => q.name === 'skill/seq/japan-1-ride'); const h = G.hero; G.cam.x += (h.x + 60 - G.cam.x) * .5; return { cell: e ? Math.floor(e.frame) : null, dash: !!h.dash }; });
      const tag = r.cell === 0 ? 'start' : r.cell === 3 ? 'mid' : r.cell === 5 ? 'end' : !r.dash && seen.end && !seen.off ? 'off' : null;
      if (tag && !seen[tag]) { seen[tag] = true; await p.evaluate(() => G.rec.step(0)); await p.screenshot({ path: path.join(SHOTS, 'rule033-japan1-' + (tag === 'off' ? 'after-dash' : tag) + '.png') }); }
    }
    info.japanShots = Object.keys(seen);
    await setup(p);
  }
  let r = await runSkill(p, 1, { maxT: 8 });
  const dash = r.rows.filter(x => x.dash);
  info.japan1 = { dashFrames: dash.length, cells: r.rows.filter(x => x.ride.length).map(x => x.ride[0].frame), size: dash[0]?.ride[0]?.size, err: r.err };
  chk.j1RideEveryDashFrame = dash.length > 3 && dash.every(x => x.ride.length === 1);
  chk.j1RideAtFeet = r.rows.filter(x => x.ride.length).every(x => Math.abs(x.ride[0].x - x.hx) < .01 && Math.abs(x.ride[0].y - x.hy) < .01) && dash.every(x => x.ride.length);
  chk.j1HeroHidden = dash.every(x => !x.heroDrawn);
  const cells = info.japan1.cells;
  chk.j1Cells0to5 = cells[0] === 0 && cells[cells.length - 1] === 5 && cells.every((c, i) => i === 0 || c >= cells[i - 1]) && [0, 1, 2, 3, 4, 5].every(c => cells.includes(c));
  chk.j1NoFx1NoBody = r.rows.every(x => !x.art.some(a => /^japan-1-(fx1|fx2|body|hero)(-d\d)?$/.test(a)));   // 게임 1과 같게 단계 그림(fx1·fx2)도 안 띄워요
  const dEnd = dash.length ? dash[dash.length - 1].t + DT : 0;
  const afterDash = r.rows.filter(x => x.t > dEnd + FADE + DT / 2);
  chk.j1RideGone = afterDash.length > 0 && afterDash.every(x => !x.ride.length);
  chk.j1HeroBack = afterDash.length > 0 && afterDash.every(x => x.heroDrawn);
  const j = judge(r); info.japan1.judge = j; chk.j1Leftovers = j.ok;
  // 일본2도 흔적
  r = await runSkill(p, 2); info.japan2 = judge(r); chk.j2Leftovers = info.japan2.ok;
  errs.japanOn = p.errs.slice(0, 3); await p.close();
  if (ONLY === 'japan') {   // ONLY=japan: 일본1 한 몸 파도(켬)만 — QA 12-18 클라우드에서 전체가 15분 넘게 걸려서
    chk.noConsoleErrors = !errs.japanOn.length; console.log(JSON.stringify(info, null, 1)); console.log(JSON.stringify(chk));
    console.log(Object.values(chk).every(v => v === true) ? 'PASS' : 'FAIL ' + Object.keys(chk).filter(k => chk[k] !== true).join(','));
    await b.close(); return;
  }
  // ---------- ⑤ 일본1 꺼짐: 예전 길 그대로 ----------
  p = await open(b, 'japan', '');
  await setup(p); await camOn(p, 0, 1.7);
  info.offFlag = await p.evaluate(() => !!UI.img['skill/seq/japan-1-ride']?.naturalWidth);
  r = await runSkill(p, 1, { maxT: 4, after: 0 });
  {
    const d = r.rows.filter(x => x.dash);
    chk.offOldFx1 = r.rows.some(x => x.art.includes('japan-1-fx1'));
    chk.offNoRide = r.rows.every(x => !x.ride.length) && !info.offFlag;
    chk.offHeroDrawn = d.length > 0 && d.some(x => x.heroDrawn);
    chk.offNoSkillEnd = await p.evaluate(() => G.dbgSkillEnds().length === 0);
  }
  await setup(p); await camOn(p, 0, 1.7);
  await p.evaluate(() => { const a = G.fighters[1]; G.dbgSkill(0, 1, { x: a.x, y: a.y }); });
  for (let f = 0; f < 9; f++) await p.evaluate(() => { G.rec.step(1 / 30); const h = G.hero; G.cam.x += (h.x + 60 - G.cam.x) * .5; });
  await p.screenshot({ path: path.join(SHOTS, 'rule033-japan1-flagoff.png') });
  // 전·후 비교 (꺼짐): 한국1 거북선이 돌진 끝난 자리에 남아요
  errs.japanOff = p.errs.slice(0, 3); await p.close();
  p = await open(b, 'korea', '');
  await setup(p); await camOn(p, 0, 1.7);
  r = await runSkill(p, 1, { maxT: 3, after: 0 });
  { const d = r.rows.filter(x => x.dash), end = d.length ? d[d.length - 1].t + DT : 0; info.korea1Off = { dashEnd: +end.toFixed(2), mountLateFrames: r.rows.filter(x => x.t >= end + .5 && x.mount).length }; }
  await setup(p); await camOn(p, 0, 1.6);
  await p.evaluate(() => { const a = G.fighters[1]; G.dbgSkill(0, 1, { x: a.x, y: a.y }); });
  for (let f = 0; f < 200; f++) { const d = await p.evaluate(() => { G.rec.step(1 / 30); const h = G.hero; G.cam.x += (h.x - G.cam.x) * .3; return !!h.dash || !!h.cast; }); if (!d) break; }
  for (let f = 0; f < 15; f++) await p.evaluate(() => G.rec.step(1 / 30));
  await p.screenshot({ path: path.join(SHOTS, 'rule033-korea1-before.png') });
  errs.koreaOff = p.errs.slice(0, 3); await p.close();
  // ---------- ① 탄·불러낸 돌진 7개 나라 + ③ 흔적 (켬) ----------
  const DASHES = { poland: [1], denmark: [1], korea: [1, 2], austria: [1, 2], finland: [1, 2], lithuania: [1] };
  info.dash = {};
  for (const [key, ns] of Object.entries(DASHES)) {
    p = await open(b, key);
    for (const n of ns) {
      await setup(p); await camOn(p, 0, 1.6);
      if (key === 'korea' && n === 1) {   // 전·후 비교 (켬): 같은 때 캡처
        await p.evaluate(() => { const a = G.fighters[1]; G.dbgSkill(0, 1, { x: a.x, y: a.y }); });
        for (let f = 0; f < 200; f++) { const d = await p.evaluate(() => { G.rec.step(1 / 30); const h = G.hero; G.cam.x += (h.x - G.cam.x) * .3; return !!h.dash || !!h.cast; }); if (!d) break; }
        for (let f = 0; f < 15; f++) await p.evaluate(() => G.rec.step(1 / 30));
        await p.screenshot({ path: path.join(SHOTS, 'rule033-korea1-after.png') });
        await setup(p);
      }
      const res = judge(await runSkill(p, n));
      info.dash[key + '-' + n] = res;
      chk['d_' + key + n] = res.ok && (res.dashEnd == null || (res.mountAfterDash.length === 0));
    }
    errs[key] = p.errs.slice(0, 3); await p.close();
  }
  chk.mountsSeenWhileDash = ['poland-1', 'denmark-1', 'korea-1', 'austria-1', 'finland-1', 'lithuania-1'].filter(id => info.dash[id]?.mountWhileDash).length >= 5;
  chk.austriaPrints = info.dash['austria-1']?.maxMarks > 0;   // 말발굽 자국이 생겼다가 스킬 끝에 같이 없어짐
  // ---------- ② 한 몸 시트 11개 (디자인 e75567b + 일본1): 탄 동안 프레임마다 발밑·장수 판 숨김·옛 몸 그림 없음 · 탄 것 끝 0.2초 뒤 없음 + ③ ----------
  const RIDES = { czechia: [1], france: [1], luxembourg: [1], netherlands: [1], portugal: [1], sweden: [1], colombia: [2], turkiye: [2] };   // 12-17 디자인 "게임 1과 같게": 멕시코1(독수리)·네덜란드2(단계 장면)는 한 몸 표에 없어요
  info.ride = {};
  for (const [key, ns] of Object.entries(RIDES)) {
    p = await open(b, key);
    for (const n of ns) {
      const id = key + '-' + n;
      await setup(p); await camOn(p, 0, 1.6);
      await p.evaluate(n => { const a = G.fighters[1]; G.dbgSkill(0, n, { x: a.x, y: a.y }); }, n);
      for (let f = 0; f < 120; f++) {   // 캡처: 달리는 칸(1~3)이 처음 보일 때
        const c = await p.evaluate(id => { G.dbgArtLog = []; G.rec.step(1 / 30); const h = G.hero; G.cam.x += (h.x + 40 - G.cam.x) * .4; const e = G.dbgArtLog.find(q => q.name === 'skill/seq/' + id + '-ride'); return e ? Math.floor(e.frame) : null; }, id);
        if (c != null && c >= 2) { await p.screenshot({ path: path.join(SHOTS, 'rule033-ride-' + id + '.png') }); break; }
      }
      await setup(p);
      const r = await runSkill(p, n);
      const rideRows = r.rows.filter(x => x.ride.length), blink = !r.rows.some(x => x.dash);   // 네덜란드2 = 순간이동(돌진 없음): 준비 0.2초 동안만 타고 옮겨지면 끝
      const riding = blink ? rideRows : r.rows.filter(x => x.dash), rEnd = riding.length ? riding[riding.length - 1].t + DT : null;
      const res = judge(r);
      res.riding = riding.length; res.cells = [...new Set(rideRows.map(x => Math.floor(x.ride[0].frame)))]; res.size = rideRows[0]?.ride[0].size;
      res.rideEvery = riding.length > 0 && riding.every(x => x.ride.length === 1) && (!blink || riding.length <= 9);
      res.atFeet = rideRows.length > 0 && rideRows.every(x => Math.abs(x.ride[0].x - x.hx) < .01 && Math.abs(x.ride[0].y - x.hy) < .01);
      res.heroHidden = riding.every(x => !x.heroDrawn);
      res.rideGone = rEnd != null && r.rows.filter(x => x.t > rEnd + FADE + DT / 2).every(x => !x.ride.length);
      res.noOldBody = r.rows.every(x => !x.art.some(a => /-(body|hero)(-d\d)?$/.test(a)));
      res.art = [...new Set(r.rows.flatMap(x => x.art))];
      info.ride[id] = res;
      chk['r_' + id] = res.rideEvery && res.atFeet && res.heroHidden && res.rideGone && res.noOldBody && res.ok;
    }
    errs['ride-' + key] = p.errs.slice(0, 3); await p.close();
  }
  // ---------- ③ 구역(장판)·방패 벽: 그 시간 동안은 있고 끝나면 0 ----------
  const ZONES = { italy: [1, 2], newzealand: [1, 2], switzerland: [1] };
  info.zone = {};
  for (const [key, ns] of Object.entries(ZONES)) {
    p = await open(b, key);
    for (const n of ns) { await setup(p); const res = judge(await runSkill(p, n)); info.zone[key + '-' + n] = res; chk['z_' + key + n] = res.ok; }
    errs[key] = p.errs.slice(0, 3); await p.close();
  }
  chk.zonesExisted = ['italy-1', 'newzealand-1', 'switzerland-1'].filter(id => info.zone[id]?.maxZones > 0).length >= 2;
  // ---------- ④ 2대2: 스킬 쓰는 중 쓰러지면 남는 것 없음 ----------
  p = await open(b, 'finland', '&rule033=1', true);
  info.team = await p.evaluate(() => ({ size: G.run.size, n: G.fighters.length, keys: G.fighters.map(f => f.country.key + ':' + f.team) }));
  await p.evaluate(() => { G.dbgFreezeAi = true; G.run.skillsLeft[1] = G.run.skillsLeft[2] = 9; for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.react = null; } for (let i = 0; i < 60; i++) G.rec.step(1 / 30); });
  // (가) 핀란드2 구역(설치) 0.6초 뒤 쓰러짐
  r = await runSkill(p, 2, { killAt: .6, maxT: 4, after: .6 });
  { const down = r.rows.filter(x => x.t >= .6 + DT + FADE - 1e-6), during = r.rows.filter(x => x.t < .6);
    info.teamZone = { hp: r.hp, zonesBefore: Math.max(0, ...during.map(x => x.left.zones)), endT: r.endT, left: down.filter(x => x.art.length || sum({ ...x.left, timers: 0 })).slice(0, 2) };
    chk.teamZoneGone = r.hp <= 0 && info.teamZone.zonesBefore > 0 && r.endT != null && r.endT <= .6 + DT + FADE && !info.teamZone.left.length;
    chk.teamStillFight = await p.evaluate(() => G.run.phase === 'fight'); }
  // (나) 되살려서 핀란드1 탄 돌진 0.2초째 쓰러짐
  await p.evaluate(() => { const h = G.hero; h.hp = h.maxHp = 1e6; h.dead = false; h.react = null; h.dash = null; h.cast = null; for (let i = 0; i < 60; i++) G.rec.step(1 / 30); });
  r = await runSkill(p, 1, { killAt: .2, maxT: 3, after: .6 });
  { const down = r.rows.filter(x => x.t >= .2 + DT + FADE - 1e-6), during = r.rows.filter(x => x.t < .2);
    info.teamDash = { hp: r.hp, mountBefore: during.some(x => x.mount || x.left.bodies), endT: r.endT, left: down.filter(x => x.mount || x.art.length || sum({ ...x.left, timers: 0 })).slice(0, 2) };
    chk.teamDashGone = r.hp <= 0 && r.endT != null && !info.teamDash.left.length; }
  errs.team = p.errs.slice(0, 3); await p.close();
  chk.noConsoleErrors = Object.values(errs).every(e => !e.length);
  info.errs = errs;
  console.log(JSON.stringify(info, null, 1));
  console.log(JSON.stringify(chk));
  console.log(Object.values(chk).every(v => v === true) ? 'PASS' : 'FAIL ' + Object.keys(chk).filter(k => chk[k] !== true).join(','));
  await b.close();
})();
