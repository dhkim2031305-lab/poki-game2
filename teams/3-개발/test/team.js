// EDD2-15·17: 팀전(사람 팀 vs AI 팀) 한 경기를 끝까지 돌려요. 내 장수도 AI로 바꿔 자동으로 싸워요.
// 쓰기: node team.js <인원 2|3> <sim|alt> [캡처폴더]
const { chromium } = require('playwright');
const [size = '2', style = 'sim', SHOTS = '.'] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/?flat=1');
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>window.G&&G.scene==='title')) break; await p.waitForTimeout(200); }
  await p.mouse.click(640,400); await p.waitForTimeout(600);
  for (let i=0;i<10 && G_scene(await p.evaluate(()=>G.scene)) !== 'mode'; i++){ await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
  function G_scene(s){ return s; }
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.evaluate(([n, st]) => { G.setup.size = +n; G.setup.style = st; }, [size, style]);
  await p.waitForTimeout(300); await p.screenshot({ path: `${SHOTS}/team-setup.png` });
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  for (let i=0;i<150;i++){ if (await p.evaluate(()=>G.scene==='play')) break; if (await p.evaluate(()=>G.scene==='map')) await p.keyboard.press('Enter'); await p.waitForTimeout(200); }
  const info = await p.evaluate(() => ({ field: [DATA.DUEL_FIELD.W, DATA.DUEL_FIELD.H], roster: G.run.roster.map(e => e.team + ':' + e.country.key + ':' + e.ctrl), n: G.fighters.length, style: G.run.style }));
  console.log(JSON.stringify(info));
  await p.evaluate(() => { G.fighters[0].ctrl = 'ai'; G.fighters[0].observations = []; });
  let shot = 0; const t0 = Date.now(); const rounds = [];
  while (Date.now() - t0 < 240000) {
    const s = await p.evaluate(() => ({ n: G.fighters.length, scene: G.scene, round: G.run.round, phase: G.run.phase, wins: G.run.wins.join(':'), f: G.fighters.map(f => f.team + Math.round(Math.max(0, f.hp))).join(' '), q: G.run.queue ? G.run.queue.A.length + '/' + G.run.queue.B.length : '' }));
    if (s.scene === 'result') { rounds.push('RESULT ' + s.wins); break; }
    const tag = s.round + ' ' + s.wins + ' fighters=' + s.n + ' q=' + s.q;
    if (s.phase === 'ko' && rounds[rounds.length - 1] !== tag) rounds.push(tag);
    if (s.phase === 'fight' && shot < 3 && Date.now() - t0 > 6000 * (shot + 1)) { await p.screenshot({ path: `${SHOTS}/team-${size}${style}-${shot}.png` }); shot++; }
    if (s.phase === 'fight') await p.evaluate(fast => { const me = G.fighters[0]; if (me.ctrl !== 'ai') { me.ctrl = 'ai'; } if (fast) { const live = G.fighters.filter(f => !f.dead && f.hp > 0); const f = live[Math.floor(Math.random() * live.length)]; if (f) f.hp -= 45; } }, !!process.env.FAST);
    await p.waitForTimeout(500);
  }
  await p.screenshot({ path: `${SHOTS}/team-${size}${style}-result.png` });
  console.log(JSON.stringify({ rounds, errs: [...new Set(errs)].slice(0, 5), secs: Math.round((Date.now() - t0) / 1000) }));
  await b.close();
})();
