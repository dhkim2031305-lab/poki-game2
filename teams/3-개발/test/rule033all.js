// v92 GDD 0-33 ③ 스킬 흔적 — 30개국 스킬 1·2 모두 (QA B2-020 residue.js와 같은 생각, EDD2-15)
//   스킬 쓰고 0.1초씩 넘기며 잼 (녹화 모드 ?rec=1, AI 멈춤, 상대 체력 크게):
//   A. QA 끝(시전 끝 + G.ents·G.skillBodies 0) + 0.3초에 그 스킬 G.fx 중 0.2초보다 더 남은 것 (QA와 같게 hitReactMark 뺌)
//   B. 물체 끝(아래 '스킬 물체'가 모두 없어진 때, 늦게 생기는 것 포함) + 0.2초에 그 스킬 G.fx가 하나라도 남았나 · 물체 끝 뒤에 새 물체가 생겼나(늦게 생김)
//      스킬 물체 = 시전·돌진·연사·탑승 · 예약(타격 3초 나눔 틱 포함, 무조건 맞기 끝 피해 sure만 빼고) · 구역·자국·소환물·탄·가두기·솟는 창 · 주인공 몸 · 날아가는 연결체 — game.js skillObjects와 같은 목록을 밖에서 다시 세요 (게임 1 '타격 3초 창'과 같은 끝)
//   D. QA 다시 잰 끝(B2-020 residue-v91-hit3: 시전 끝 + G.ents·G.skillBodies 0 + 그 스킬 예약(G.timers, 나눔 틱 포함) 0) + 0.3초에 그 스킬 G.fx 중 0.2초보다 더 남은 것 · 15초 안에 안 끝나면 timeout
//   C. 단계 장면(stageFx 타격 3초 반복)·끝 터짐(fx3)까지 끝난 뒤 + 0.2초에 그 스킬 것이 하나라도(그림·장면·몸) 남았나
//   켬/끔 비교: FLAG=0 이면 ?rule033 없이 (웹판 그대로)
// 사용: G2=http://localhost:8111 [FLAG=0] node rule033all.js [나라,나라...]
const { chromium } = require('playwright');
const G2 = process.env.G2 || 'http://localhost:8080', ON = process.env.FLAG !== '0';
const ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
(async () => {
  const b = await chromium.launch({ args: ARGS });
  let keys = process.argv[2] ? process.argv[2].split(',') : null;
  const rows = [], errs = {};
  if (!keys) { const p0 = await b.newPage(); await p0.goto(G2 + '/web/', { timeout: 180000 }); await p0.waitForFunction(() => window.DATA, null, { timeout: 180000 }); keys = await p0.evaluate(() => DATA.COUNTRIES.map(c => c.key)); await p0.close(); }
  for (const key of keys) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    errs[key] = []; p.on('pageerror', e => errs[key].push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errs[key].push(m.text()); });
    await p.addInitScript(() => { try { localStorage.setItem('aw.langNoticeDone', 'true'); } catch {} });
    await p.goto(G2 + '/web/?rec=1&video=0&flat=1' + (ON ? '&rule033=1' : ''), { timeout: 180000 });
    for (let i = 0; i < 300; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.mouse.click(640, 400); await p.waitForTimeout(600);
    for (let i = 0; i < 10 && (await p.evaluate(() => G.scene)) !== 'select'; i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.keyboard.press('Enter');
    for (let i = 0; i < 150; i++) { const s = await p.evaluate(() => G.scene); if (s === 'play') break; if (s === 'map') await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
    for (let i = 0; i < 400; i++) { const ph = await p.evaluate(() => { G.rec.step(.25); return G.run?.phase; }); if (ph === 'fight') break; }
    for (let i = 0; i < 300; i++) { const ok = await p.evaluate(() => { G.rec.step(1 / 30); return G.rec.ready(); }); if (ok && i > 4) break; }
    for (const n of [1, 2]) {
      const r = await p.evaluate(n => {
        const DT = .1;
        G.dbgFreezeAi = true; DATA.DUEL.zone = null; const F = DATA.DUEL_FIELD.floor, h = G.hero, a = G.fighters[1];
        const cy = (F.y0 + F.y1) / 2, cx = (F.x0 + F.x1) / 2;
        for (const f of G.fighters) { f.hp = f.maxHp = 1e6; f.level = 0; f.high = false; f.platLift = 0; f.react = null; f.inv = 0; }
        h.x = cx - 200; h.y = cy; a.x = cx + 150; a.y = cy; G.run.skillsLeft[1] = G.run.skillsLeft[2] = 9;
        for (let i = 0; i < 40; i++) G.rec.step(.1);   // 지난 스킬이 다 끝나게 (4초)
        const id = h.country.key + '-' + n;
        G.dbgSkill(0, n, { x: a.x, y: a.y });
        const s = h.heroSkill?.source; if (!s || s.id !== id) return { id, err: 'no cast' };
        const own = o => !!o && (o.source === s || o.from === s || o.dash?.source === s || o.echo?.source === s);
        const objs = () => {
          const L = [];
          if (h.dash?.source === s || h.barrage?.source === s || (h.heroSkill?.source === s && (h.cast || h.poseFollow || h.skillDebit != null || h.skillBattery?.mount?.()))) L.push('caster');
          if (G.timers.some(tm => tm.source === s && !tm.done && tm.quiet !== 'sure')) L.push('timer');
          for (const k of ['zones', 'marks', 'ents', 'shots', 'domes', 'spikes']) if ((G[k] || []).some(own)) L.push(k);
          if (s.body && G.skillBodies.includes(s.body)) L.push('body');
          if (G.fx.some(e => own(e) && (e.type === 'flight' || e.linkDmg))) L.push('flight');
          return L;
        };
        const fxLeft = (minLeft, skip) => G.fx.filter(e => own(e) && !(skip && skip.has(e.kind)) && (e.life ?? 0) - (e.t ?? 0) > minLeft).map(e => e.kind + ':' + (e.type || '') + '(' + ((e.life ?? 0) - (e.t ?? 0)).toFixed(1) + ')');
        const scene = () => ['stageFx', 'fx3'].filter(k => (G[k] || []).some(own));
        let tD = null, D = null;
        let t = 0, tQA = null, tObj = null, tEnd = null, A = null, B = null, C = null, late = null, lastArt = null, lastObj = [];
        const OK_KIND = new Set(['hitReactMark']);
        for (let f = 1; f <= 160; f++) {
          G.dbgArtLog = []; G.rec.step(DT); t = +(f * DT).toFixed(2);
          if (G.dbgArtLog.some(e => e.name.includes('/' + id + '-') || e.name.endsWith('/' + id))) lastArt = t;
          const casting = !!(h.dash || h.barrage || h.cast || G.dbgCastTail?.(0)?.casting);
          if (tQA == null && !casting && !G.ents.length && !(G.skillBodies?.length)) tQA = t;
          if (tQA != null && A == null && t >= tQA + .3 - 1e-6) A = fxLeft(.2, OK_KIND);
          if (tD == null && !casting && !G.ents.length && !(G.skillBodies?.length) && !G.timers.some(tm => tm.source === s && !tm.done)) tD = t;
          if (tD != null && D == null && t >= tD + .3 - 1e-6) D = fxLeft(.2, OK_KIND);
          const L = objs();
          if (tObj == null) { if (!L.length) tObj = t; else lastObj = L; }
          else if (L.length && late == null) late = { t, what: L };
          if (tObj != null && B == null && t >= tObj + .2 - 1e-6) B = { fx: fxLeft(0), body: s.body && G.skillBodies.includes(s.body) ? 1 : 0 };
          if (tObj != null && tEnd == null && !L.length && !scene().length) tEnd = t;
          if (tEnd != null && C == null && t >= tEnd + .2 - 1e-6) C = { fx: fxLeft(0), scene: scene(), body: s.body && G.skillBodies.includes(s.body) ? 1 : 0, art: G.dbgArtLog.filter(e => e.name.includes('/' + id + '-')).map(e => e.name.split('/').pop()) };
          if (A != null && B != null && C != null && D != null && t >= Math.max(tQA, tEnd, tD) + 1) break;
        }
        const timersLeft = D == null ? G.timers.filter(tm => tm.source === s && !tm.done).map(tm => (tm.quiet || 'after') + ':' + tm.t) : undefined;
        return { id, tQA, tObj, tEnd, tD, lastObj, A, B, C, D, timersLeft, late, lastArt };
      }, n);
      r.okA = !r.err && r.A != null && !r.A.length;
      r.okB = !r.err && r.B != null && !r.B.fx.length && !r.B.body && !r.late;
      r.okD = !r.err && r.D != null && !r.D.length;
      r.okC = !r.err && r.C != null && !r.C.fx.length && !r.C.scene.length && !r.C.body && !r.C.art.length;
      rows.push(r);
      console.log((r.okA ? 'A✅' : 'A❌') + ' ' + (r.okB ? 'B✅' : 'B❌') + ' ' + (r.okC ? 'C✅' : 'C❌') + ' ' + (r.okD ? 'D✅' : 'D❌') + ' ' + JSON.stringify(r));
    }
    await p.close();
  }
  const nA = rows.filter(r => !r.okA).length, nB = rows.filter(r => !r.okB).length, nC = rows.filter(r => !r.okC).length, nD = rows.filter(r => !r.okD).length, nE = Object.values(errs).filter(v => v.length).length;
  console.log(JSON.stringify({ flag: ON ? 'on' : 'off', skills: rows.length, residueQA: nA, residueObj: nB, residueEnd: nC, residueQAhit3: nD, failIds: { A: rows.filter(r => !r.okA).map(r => r.id), D: rows.filter(r => !r.okD).map(r => r.id), B: rows.filter(r => !r.okB).map(r => r.id), C: rows.filter(r => !r.okC).map(r => r.id) }, errors: Object.fromEntries(Object.entries(errs).filter(([, v]) => v.length)) }));
  console.log(ON ? (nB || nC || nE ? 'FAIL B ' + nB + ' C ' + nC + ' 오류 ' + nE : 'PASS') + ' (QA 끝 기준 A ' + nA + ' · QA 다시 잰 끝 D ' + nD + ' /' + rows.length + ')' : 'OFF A ' + nA + ' B ' + nB + ' C ' + nC + ' D ' + nD + ' /' + rows.length);
  await b.close();
})();
