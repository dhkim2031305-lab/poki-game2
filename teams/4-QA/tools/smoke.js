// QA 하네스 1단계 (EDD2-24): 게임을 헤드리스 크롬으로 띄워 캡처·콘솔 에러를 모아요.
// 쓰는 법: node teams/4-QA/tools/smoke.js [사이트=web|all] [대기초=6]
// 결과: teams/4-QA/shots/<날짜>/<사이트>-<화면>.png, report.json
// 게임 코드는 건드리지 않아요. 개발 서버(tools/server.js)를 잠깐 띄웠다 꺼요.
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../../..');
const SITES = ['web', 'poki', 'crazygames', 'gamedistribution'];
const arg = process.argv[2] || 'web';
const sites = arg === 'all' ? SITES : [arg];
const waitSec = Number(process.argv[3] || 6);
const PORT = 8000 + Math.floor(Math.random() * 900);
const day = new Date().toISOString().slice(0, 10);
const OUT = path.join(ROOT, 'teams/4-QA/shots', day);
fs.mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { name: 'P-phone-portrait', width: 390, height: 700, isMobile: true, hasTouch: true },
  { name: 'L-phone-landscape', width: 700, height: 390, isMobile: true, hasTouch: true },
  { name: 'L2-design-844', width: 844, height: 390, isMobile: true, hasTouch: true },   // 디자인 기준 화면 (ui.md)
  { name: 'D-pc', width: 1280, height: 720, isMobile: false, hasTouch: false },
];

const waitServer = async (url, ms = 10000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    try { const r = await fetch(url); if (r.ok) return; } catch {}
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('개발 서버가 안 떠요: ' + url);
};

(async () => {
  const server = spawn('node', ['tools/server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  const reports = [];
  let browser;
  try {
    await waitServer(`http://localhost:${PORT}/web/`);
    browser = await chromium.launch();
    for (const site of sites) {
    const url = `http://localhost:${PORT}/${site}/`;
    const report = { date: new Date().toISOString(), site, url: `/${site}/`, views: [] };
    reports.push(report);
    for (const v of VIEWS) {
      const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, isMobile: v.isMobile, hasTouch: v.hasTouch, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = [], failed = [], sdk = [];
      // 사이트 SDK가 localhost에서 내는 에러는 따로 세요 (개발팀 tools/smoke.js와 같은 기준). 우리 파일 실패·우리 코드 에러만 실패로 봐요.
      const SDK_NOISE = /Cross-Origin-Opener-Policy|browsingTopics|Failed to load resource|frame-ancestors/;   // frame-ancestors: GD SDK가 google.com을 띄울 때 (12-16)
      const ours = u => u.startsWith(`http://localhost:${PORT}/`);
      page.on('console', m => { if (m.type() === 'error') (SDK_NOISE.test(m.text()) ? sdk : errors).push(m.text()); });
      page.on('pageerror', e => (SDK_NOISE.test(e.message) && !(e.stack || '').includes(`localhost:${PORT}`) ? sdk : errors).push('pageerror: ' + e.message + ' @ ' + ((e.stack || '').split('\n').find(l => /at /.test(l)) || '').trim().replace(`http://localhost:${PORT}`, '')));
      page.on('requestfailed', r => (ours(r.url()) ? failed : sdk).push(r.url().replace(`http://localhost:${PORT}`, '') + ' ' + (r.failure() || {}).errorText));
      page.on('response', r => { if (r.status() >= 400) (ours(r.url()) ? failed : sdk).push(r.url().replace(`http://localhost:${PORT}`, '') + ' ' + r.status()); });
      const t0 = Date.now();
      await page.goto(url, { waitUntil: 'load' });
      const loadMs = Date.now() - t0;
      await page.waitForTimeout(waitSec * 1000);
      const shot = `${site}-${v.name}.png`;
      await page.screenshot({ path: path.join(OUT, shot) });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      report.views.push({ view: v.name, size: `${v.width}x${v.height}`, loadMs, consoleErrors: errors, failedRequests: failed, sdkNoise: sdk.length, horizontalScroll: overflow, screenshot: shot });
      await ctx.close();
    }
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  let bad = 0;
  for (const report of reports) {
  fs.writeFileSync(path.join(OUT, `report-${report.site}.json`), JSON.stringify(report, null, 2));
  console.log(`— /${report.site}/`);
  for (const v of report.views) {
    const n = v.consoleErrors.length + v.failedRequests.length + (v.horizontalScroll ? 1 : 0);
    bad += n;
    console.log(`${n ? '❌' : '✅'} ${v.view} ${v.size} 로딩 ${v.loadMs}ms · 콘솔 에러 ${v.consoleErrors.length} · 실패 요청 ${v.failedRequests.length} · 가로 스크롤 ${v.horizontalScroll ? '있음' : '없음'}${v.sdkNoise ? ` (사이트 SDK 쪽 ${v.sdkNoise}건 제외)` : ''}`);
    v.consoleErrors.slice(0, 5).forEach(e => console.log('   ·', e.slice(0, 200)));
    v.failedRequests.slice(0, 5).forEach(e => console.log('   ·', e));
  }
  }
  console.log(`캡처·보고서: teams/4-QA/shots/${day}/`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
