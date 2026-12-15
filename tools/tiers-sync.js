// 디자인 3D 상징물 자리 값 → src/data.js (개발팀 2026-12-15, 맵-기준 6-5)
//   teams/2-디자인/map-top/tiers.json (맵별 층 판·계단·막는 덩어리) · roof1v1.json (1대1 옥상 모양·막는 조각)
//   → src/data.js 의 "// ↓ 3D 상징물 자리" ~ "// ↑ 3D 상징물 자리 끝" 사이를 다시 써요. 디자인이 모델을 고치면 다시 돌려요.
// 사용: node tools/tiers-sync.js [--check]   (--check = 바뀌는지만 보고 안 써요)
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), TOP = path.join(ROOT, 'teams', '2-디자인', 'map-top'), DATA = path.join(ROOT, 'src', 'data.js');
const tiers = JSON.parse(fs.readFileSync(path.join(TOP, 'tiers.json'), 'utf8')), roof = JSON.parse(fs.readFileSync(path.join(TOP, 'roof1v1.json'), 'utf8'));
const r2 = v => Math.round(v * 100) / 100;
// 잘게 나뉜 네모 합치기: 같은 x 범위로 앞뒤가 붙은 것 → 같은 z 범위로 좌우가 붙은 것
function merge(rects) {
  let R = rects.map(r => r.map(r2));
  for (const [a, b, c, d] of [[0, 2, 1, 3], [1, 3, 0, 2]]) {   // [같아야 하는 두 칸, 이어 붙일 두 칸]
    R.sort((p, q) => p[a] - q[a] || p[b] - q[b] || p[c] - q[c]);
    const out = [];
    for (const r of R) { const l = out[out.length - 1]; if (l && l[a] === r[a] && l[b] === r[b] && Math.abs(l[d] - r[c]) < .011) l[d] = r[d]; else out.push([...r]); }
    R = out;
  }
  return R;
}
const out = {}; let n0 = 0, n1 = 0;
for (const [key, v] of Object.entries(tiers)) {
  if (key.startsWith('_')) continue;
  const t = v.tiers.map(q => q.shape === 'poly' ? { l: q.level, h: q.h, p: q.pts.map(p => p.map(r2)) } : { l: q.level, h: q.h, e: q.shape === 'ellipse' ? 1 : 0, c: q.c.map(r2), s: q.size.map(r2) });
  const s = v.stairs.map(q => [q.frm, q.to, q.dir, r2(q.c), r2(q.w), r2(q.top), r2(q.bottom)]);
  const b = {};
  for (const q of v.blocks) (b[q.level] = b[q.level] || []).push(q.rect);
  for (const k of Object.keys(b)) { n0 += b[k].length; b[k] = merge(b[k]); n1 += b[k].length; }
  out[key] = { t, s, b };
}
const keys = Object.keys(roof).filter(k => !k.startsWith('_'));
const R1 = { w: 13.6, h: 7.33, unit: 86, maps: keys, ellipse: keys.filter(k => roof[k].shape === 'ellipse'), blocks: Object.fromEntries(keys.filter(k => roof[k].blocks.length).map(k => [k, roof[k].blocks])) };
const js = o => JSON.stringify(o).replace(/"([A-Za-z_]\w*)":/g, '$1:').replace(/"/g, "'");
const block = `  // ↓ 3D 상징물 자리 (tools/tiers-sync.js가 디자인 teams/2-디자인/map-top/{tiers,roof1v1}.json에서 만들어요 — 손으로 고치지 마세요)
  //   roof1v1 = 1대1 옥상 (맵-기준 6-5): 맵 정가운데 13.6×7.33(장수 키 1 = 86 → 약 1170×630) · ellipse = 그 네모에 꼭 맞는 타원 · blocks = 옥상 안 비율 네모 [x0, y0, x1, y1] (y 뒤 0 → 앞 1)
  //   tiers = 맵별 층: t 판 {l 층 번호, h 높이, e 타원, c [x, z] 가운데, s [가로, 세로]} 또는 {l, h, p 꼭짓점} · s 계단 [아래 층, 위 층, 방향 S/W/E, 가운데, 폭, 위쪽 끝, 아래쪽 끝] · b 층별 막는 네모 [x0, z0, x1, z1] — 장수 키 단위, 맵 가운데 기준, +z 앞
  DUEL.roof1v1 = ${js(R1)};
  DUEL.tiers = ${js(out)};
  // ↑ 3D 상징물 자리 끝
`;
let src = fs.readFileSync(DATA, 'utf8');
const a = src.indexOf('  // ↓ 3D 상징물 자리'), z = src.indexOf('  // ↑ 3D 상징물 자리 끝');
if (a < 0 || z < 0) { console.error('src/data.js에 "// ↓ 3D 상징물 자리" 표시가 없어요'); process.exit(1); }
const end = src.indexOf('\n', z) + 1, same = src.slice(a, end) === block;
console.log(`맵 ${Object.keys(out).length}곳 · 막는 네모 ${n0} → ${n1}개(합침) · ${(block.length / 1024).toFixed(1)}KB · ${same ? '바뀐 것 없음' : '바뀜'}`);
if (!same && !process.argv.includes('--check')) { fs.writeFileSync(DATA, src.slice(0, a) + block + src.slice(end)); console.log('src/data.js 고침'); }
