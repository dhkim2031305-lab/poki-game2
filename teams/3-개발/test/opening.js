// 장수 오프닝 영상 (v75, 사용자 2026-12-14 "만들어지는 즉시 게임에 적용할 수 있게 코드 먼저"): 처음 확정 → 재생·자막 → 0.5초 전 건너뛰기 무시 → Esc 건너뛰기 → 지도 · 두 번째는 생략 · 이야기 ▶ · 영상 없는 나라는 바로 · ?video=0 끔
// 사용: node opening.js [캡처폴더]
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const SHOTS = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const out = {}; let fail = 0;
  const open = async (q, lang) => {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(l => { try { if (l) localStorage.setItem('aw.langPick', JSON.stringify(l)); else localStorage.removeItem('aw.langPick'); } catch {} }, lang);
    await p.goto((process.env.G2 || 'http://localhost:8080') + '/web/' + q);
    for (let i = 0; i < 150; i++) { if (await p.evaluate(() => window.G && G.scene === 'title')) break; await p.waitForTimeout(200); }
    await p.evaluate(() => { try { for (const k of Object.keys(localStorage)) if (k.startsWith('aw.video.seen.')) localStorage.removeItem(k); } catch {} });
    await p.mouse.click(640, 400); await p.waitForTimeout(500);
    for (let i = 0; i < 10 && !(await p.evaluate(() => G.scene === 'select')); i++) { await p.keyboard.press('Enter'); await p.waitForTimeout(400); }
    return { p, errs };
  };
  const pick = async (p, key) => { await p.evaluate(k => { G.sel = DATA.COUNTRIES.findIndex(c => c.key === k); }, key); await p.waitForTimeout(1500); };
  const state = p => p.evaluate(() => { const v = document.querySelector('video'); const cap = [...document.querySelectorAll('body *')].find(e => /caption|subtitle|자막/i.test(e.className) && e.textContent.trim());
    return { scene: G.scene, video: !!v && v.isConnected && getComputedStyle(v).display !== 'none', t: v ? +v.currentTime.toFixed(2) : null, src: v ? (v.currentSrc || v.src).split('/').pop() : null, cap: cap ? cap.textContent.trim().slice(0, 40) : null }; });
  { // 한국어: 한국 처음 확정 → 재생
    const { p, errs } = await open('?video=1', null); await pick(p, 'korea');   // 언어 안 고름 → 한국 장수 = 한국어
    await p.keyboard.press('Enter'); await p.waitForTimeout(250);
    const a = await state(p); await p.keyboard.press('Escape'); await p.waitForTimeout(100);   // 0.5초 전 → 무시
    const b1 = await state(p); await p.waitForTimeout(4200);
    const c = await state(p); if (SHOTS) await p.screenshot({ path: SHOTS + '/opening-ko.png' });
    await p.keyboard.press('Escape'); await p.waitForTimeout(800);
    const d = await state(p);
    out.ko = { start: a, earlyEsc: b1, mid: c, afterSkip: d };
    const okKo = a.video && b1.video && c.video && c.t > 2 && /[가-힣]/.test(c.cap || '') && !d.video && d.scene !== 'select';
    // 다시 고르기 → 이번엔 생략, 이야기 ▶ 다시 보기
    await p.evaluate(() => { G.scene = 'select'; }); await pick(p, 'korea');
    out.ko.story = await p.evaluate(() => typeof OpeningVideo !== 'undefined' && OpeningVideo.available?.('korea'));
    if (SHOTS) await p.screenshot({ path: SHOTS + '/opening-select-story.png' });
    await p.keyboard.press('Enter'); await p.waitForTimeout(400);
    const e = await state(p); out.ko.second = e;
    const okSecond = !e.video;
    // 영상 없는 나라 → 바로 다음 (출시팀 시험판은 한국·일본만)
    await p.evaluate(() => { G.scene = 'select'; }); await pick(p, 'usa');
    await p.keyboard.press('Enter'); await p.waitForTimeout(600);
    const f = await state(p); out.ko.noVideo = f;
    const okNo = !f.video && f.scene !== 'select';
    out.ko.errs = errs.slice(0, 3);
    out.ko.ok = { okKo, okSecond, okNo }; if (!okKo || !okSecond || !okNo || errs.length) fail++;
    await p.close();
  }
  { // 영어: 같은 영상(ko 대체) + 영어 자막
    const { p, errs } = await open('?video=1', 'en'); await pick(p, 'korea');
    await p.keyboard.press('Enter'); await p.waitForTimeout(4500);
    const a = await state(p); if (SHOTS) await p.screenshot({ path: SHOTS + '/opening-en.png' });
    out.en = { mid: a, errs: errs.slice(0, 3) }; if (!a.video || !/^[A-Za-z]/.test(a.cap || '') || errs.length) fail++;   // 설정에서 영어 고름 → 영어 자막
    await p.close();
  }
  { // 일본 장수(게임 안 언어 ja) → en 영상 + 자막(ja 없으면 en)
    const { p, errs } = await open('?video=1', null); await pick(p, 'japan');
    await p.keyboard.press('Enter'); await p.waitForTimeout(4500);
    const a = await state(p); if (SHOTS) await p.screenshot({ path: SHOTS + '/opening-japan.png' });
    out.japan = { mid: a, errs: errs.slice(0, 3) }; if (!a.video || a.src !== 'japan-en.mp4' || !a.cap || errs.length) fail++;
    await p.close();
  }
  { // ?video=0 → 꺼짐
    const { p, errs } = await open('?video=0', 'ko'); await pick(p, 'korea');
    await p.keyboard.press('Enter'); await p.waitForTimeout(800);
    const a = await state(p); out.off = { ...a, errs: errs.slice(0, 3) }; if (a.video || errs.length) fail++;
    await p.close();
  }
  console.log(JSON.stringify(out)); console.log(fail ? 'FAIL ' + fail : 'PASS'); await b.close();
})();
