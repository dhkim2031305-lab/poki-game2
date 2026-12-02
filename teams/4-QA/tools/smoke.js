// QA 하네스 1단계 (EDD2-24): 게임을 헤드리스 크롬으로 띄워 캡처·콘솔 에러를 모아요.
// 쓰는 법: node teams/4-QA/tools/smoke.js [사이트=web] [대기초=6]
// 결과: teams/4-QA/shots/<날짜>/<사이트>-<화면>.png, report.json
// 게임 코드는 건드리지 않아요. 개발 서버(tools/server.js)를 잠깐 띄웠다 꺼요.
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '../../..');
const site = process.argv[2] || 'web';
const waitSec = Number(process.argv[3] || 6);
const PORT = 8000 + Math.floor(Math.random() * 900);
const day = new Date().toISOString().slice(0, 10);
const OUT = path.join(ROOT, 'teams/4-QA/shots', day);
fs.mkdirSync(OUT, { recursive: true });

const VIEWS = [
  { name: 'P-phone-portrait', width: 390, height: 700, isMobile: true, hasTouch: true },
  { name: 'L-phone-landscape', width: 700, height: 390, isMobile: true, hasTouch: true },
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
  const url = `http://localhost:${PORT}/${site}/`;
  const report = { date: new Date().toISOString(), site, url: `/${site}/`, views: [] };
  let browser;
  try {
    await waitServer(url);
    browser = await chromium.launch();
    for (const v of VIEWS) {
      const ctx = await browser.newContext({ viewport: { width: v.width, height: v.height }, isMobile: v.isMobile, hasTouch: v.hasTouch, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      const errors = [], failed = [];
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', e => errors.push('pageerror: ' + e.message));
      page.on('requestfailed', r => failed.push(r.url().replace(`http://localhost:${PORT}`, '') + ' ' + (r.failure() || {}).errorText));
      page.on('response', r => { if (r.status() >= 400) failed.push(r.url().replace(`http://localhost:${PORT}`, '') + ' ' + r.status()); });
      const t0 = Date.now();
      await page.goto(url, { waitUntil: 'load' });
      const loadMs = Date.now() - t0;
      await page.waitForTimeout(waitSec * 1000);
      const shot = `${site}-${v.name}.png`;
      await page.screenshot({ path: path.join(OUT, shot) });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      report.views.push({ view: v.name, size: `${v.width}x${v.height}`, loadMs, consoleErrors: errors, failedRequests: failed, horizontalScroll: overflow, screenshot: shot });
      await ctx.close();
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
  fs.writeFileSync(path.join(OUT, `report-${site}.json`), JSON.stringify(report, null, 2));
  let bad = 0;
  for (const v of report.views) {
    const n = v.consoleErrors.length + v.failedRequests.length + (v.horizontalScroll ? 1 : 0);
    bad += n;
    console.log(`${n ? '❌' : '✅'} ${v.view} ${v.size} 로딩 ${v.loadMs}ms · 콘솔 에러 ${v.consoleErrors.length} · 실패 요청 ${v.failedRequests.length} · 가로 스크롤 ${v.horizontalScroll ? '있음' : '없음'}`);
    v.consoleErrors.slice(0, 5).forEach(e => console.log('   ·', e.slice(0, 200)));
    v.failedRequests.slice(0, 5).forEach(e => console.log('   ·', e));
  }
  console.log(`캡처·보고서: teams/4-QA/shots/${day}/`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
