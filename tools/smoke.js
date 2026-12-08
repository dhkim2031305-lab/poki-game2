// 개발팀 실행 확인 도구 (게임 코드는 건드리지 않아요)
// 쓰는 법: npm run smoke            → /web/ 확인
//          npm run smoke -- poki web → 여러 사이트
// 하는 일: 개발 서버를 켜고 → 헤드리스 크롬으로 열어 → 타이틀 → 장수 고르기 → 전투까지 진행 → 콘솔 에러·화면 캡처
// 캡처: dist/smoke/<사이트>-<장면>.png (git 제외)
const { spawn } = require('child_process');
const path = require('path'), fs = require('fs');
const root = path.join(__dirname, '..');
const sites = process.argv.slice(2).length ? process.argv.slice(2) : ['web'];
const outDir = path.join(root, 'dist', 'smoke');
fs.mkdirSync(outDir, { recursive: true });

let chromium;
try { ({ chromium } = require('playwright')); } catch { console.error('playwright가 없어요. 클라우드 세션에는 깔려 있어요.'); process.exit(2); }

const wait = ms => new Promise(r => setTimeout(r, ms));
async function waitFor(p, fn, ms) { const end = Date.now() + ms; while (Date.now() < end) { if (await p.evaluate(fn).catch(() => false)) return true; await wait(200); } return false; }

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { cwd: root, stdio: 'ignore' });
  await wait(1200);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let fail = 0;
  for (const site of sites) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errs = [], sdk = [];
    // 사이트 SDK가 localhost에서 내는 에러(COOP 무시·browsingTopics·광고 404)는 따로 세요. 우리 파일 404는 errs로.
    const SDK_NOISE = /Cross-Origin-Opener-Policy|browsingTopics|Failed to load resource/;
    page.on('pageerror', e => (SDK_NOISE.test(e.message) && !/localhost:8080/.test(e.stack || '') ? sdk : errs).push(e.message));   // 우리 코드 에러는 스택에 localhost:8080이 있어요
    page.on('console', m => { if (m.type() === 'error') (SDK_NOISE.test(m.text()) ? sdk : errs).push(m.text()); });
    page.on('response', r => { if (r.status() >= 400 && r.url().startsWith('http://localhost:8080/')) errs.push(`${r.status()} ${r.url()}`); });
    const step = [];
    try {
      await page.goto(`http://localhost:8080/${site}/`);
      step.push(['로딩→타이틀', await waitFor(page, () => window.G && G.scene === 'title', 30000)]);
      await page.screenshot({ path: path.join(outDir, `${site}-title.png`) });
      // 타이틀 → 모드 고르기 → 장수 고르기 → 맵 고르기 → 경기 (EDD2-15): 경기가 될 때까지 Enter
      const end = Date.now() + 30000;
      while (Date.now() < end && !(await page.evaluate(() => G.scene === 'play' && !!G.hero))) {
        if (await page.evaluate(() => ['title', 'mode', 'select', 'map'].includes(G.scene))) await page.keyboard.press('Enter');
        await wait(700);
      }
      step.push(['전투 시작', await waitFor(page, () => G.scene === 'play' && !!G.hero, 5000)]);
      await wait(3000);
      await page.screenshot({ path: path.join(outDir, `${site}-play.png`) });
    } catch (e) { errs.push('도구 오류: ' + e.message); }
    // 광고 SDK가 localhost에서 내는 에러는 따로 봐요
    const ok = step.every(s => s[1]) && errs.length === 0;
    if (!ok) fail++;
    console.log(`${ok ? '✔' : '✘'} /${site}/  ${step.map(([n, v]) => `${n} ${v ? 'OK' : '실패'}`).join(' · ')}  게임 에러 ${errs.length}건${sdk.length ? ` (사이트 SDK 쪽 ${sdk.length}건은 제외)` : ''}`);
    errs.slice(0, 5).forEach(e => console.log('   - ' + e.slice(0, 200)));
    await page.close();
  }
  await browser.close(); server.kill();
  console.log(`캡처: ${path.relative(root, outDir)}/`);
  process.exit(fail ? 1 : 0);
})();
