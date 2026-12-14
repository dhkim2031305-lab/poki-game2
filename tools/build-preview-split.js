// 폰 미리보기 나눠 싣기 (의존성 없음): dist/preview-split/index.html + a/<나라>.json 30개
//   node tools/build-preview-split.js
// 왜: 한 파일 빌드(build-single.js)가 그림이 늘어 85MB → 아티팩트 한 파일 한도(16MB)를 넘어요 (팀장 2026-11-30 제안 '가').
// 방법: index.html 하나에 공통 그림만 data URI(window.__A)로 넣고, 나라별 그림·소리는 a/<나라>.json(경로→data URI)으로 나눠요.
//       <img>.src·fetch('assets/...') 가 그 나라 파일을 처음 찾을 때 a/<나라>.json 을 받아 채운 뒤 넣어요.
const fs = require('fs');
const path = require('path');
const { webBuf, webSize, requalify } = require('./web-resize');
const { renderIndex, adapterPath, ROOT } = require('./platforms');
const SRC = path.join(ROOT, 'src');
const OUT = process.env.PREVIEW_OUT ? path.resolve(process.env.PREVIEW_OUT) : path.join(ROOT, 'dist', 'preview-split');
const LIMIT_MB = 16;
const ARTIFACT_LIMIT = 256 * 1048576;
const STEAM = process.env.PREVIEW_STEAM === '1';
const FULL_ART = STEAM || process.env.WEB_FULL === '1';
const STEAM_Q = process.env.PREVIEW_STEAM_Q || '85';

const MIME = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary' };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const keys = [...fs.readFileSync(path.join(SRC, 'data.js'), 'utf8').matchAll(/C\('(\w+)', '\w+'/g)].map(m => m[1]);
if (keys.length !== 30) throw new Error('나라 30개를 못 찾았어요: ' + keys.length);
const only = process.env.PREVIEW_ONLY == null ? null : [...new Set(process.env.PREVIEW_ONLY.split(',').map(k => k.trim()).filter(Boolean))];
if (only && (!only.length || only.some(k => !keys.includes(k)))) throw new Error('PREVIEW_ONLY에 올바른 나라 키를 넣어 주세요.');
const selectedKeys = only ? keys.filter(k => only.includes(k)) : keys;
// 고르기 화면에 모든 나라가 쓰는 그림(장수 얼굴·국기)과 여러 나라가 같이 쓰는 그림은 공통
const SHARED = new Set(['skill/seq/korea-debris.webp', 'weapon/korea-ranged.webp', 'weapon/israel-ranged.webp', 'skill/prop/israel-1.webp']);
const ownerOf = rel => {
  const f = rel.replace(/^assets\//, '');
  if (/^hero\/\w+\.webp$/.test(f) || f.startsWith('flag/') || SHARED.has(f)) return null;
  for (const k of keys) if (new RegExp(`(^|[/-])${k}([-./]|$)`).test(f)) return k;
  return null;
};

const skip = require('./release-skip').releaseSkip(SRC);
// 미리보기에만 덮어쓸 그림 (디자인 시안, 사용자 최종 승인 전 — src/assets 원본은 그대로): PREVIEW_EXTRA=<폴더> 안 assets/... 가 같은 경로를 덮어써요
//   기본 폴더: teams/3-개발/미리보기-덮어쓰기 (사용자가 승인해 디자인팀이 src/assets에 넣으면 여기서 지워요)
const EXTRA_DEF = path.join(ROOT, 'teams', '3-개발', '미리보기-덮어쓰기');
const EXTRA = process.env.PREVIEW_EXTRA ? path.resolve(process.env.PREVIEW_EXTRA) : fs.existsSync(EXTRA_DEF) ? EXTRA_DEF : null;
const extraOf = f => { if (!EXTRA) return null; const e = path.join(EXTRA, path.relative(SRC, f)); return fs.existsSync(e) ? e : null; };
const extraNew = EXTRA && fs.existsSync(path.join(EXTRA, 'assets')) ? walk(path.join(EXTRA, 'assets')).filter(e => !fs.existsSync(path.join(SRC, path.relative(EXTRA, e)))) : [];
const included = rel => { const k = ownerOf(rel); return !k || selectedKeys.includes(k); };
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'a'), { recursive: true });

const artBase = {}, common = {}, packs = Object.fromEntries(selectedKeys.map(k => [k, {}]));
for (const f0 of [...walk(path.join(SRC, 'assets')), ...extraNew.map(e => path.join(SRC, path.relative(EXTRA, e)))]) {
  const f = f0;
  const m = MIME[path.extname(f).toLowerCase()]; if (!m) continue;
  const rel = path.relative(SRC, f).split(path.sep).join('/');
  if (rel.startsWith('assets/video/')) continue;   // (사용자 2026-12-14 오프닝 영상 코드 먼저)
  if (skip(rel.replace(/^assets\//, ''))) continue;   // 게임이 안 부르는 그림은 빼요 (tools/release-skip.js, EDD2-19)
  const k = ownerOf(rel);
  if (k && !selectedKeys.includes(k)) continue;
  const original = fs.readFileSync(extraOf(f) || f);
  if (FULL_ART && m === 'image/webp') {
    const size = webSize(rel, original);
    if (size) artBase[rel.slice(7, -5)] = size;
  }
  const buf = STEAM
    ? (m === 'image/webp' ? requalify(rel, original, STEAM_Q, 'preview-steam-v1') : original)
    : webBuf(rel, original);
  (k ? packs[k] : common)[rel] = { buf, m };
}
// 공통 그림이 16MB를 넘게 커져서(게임 1 최신 그림 동기화 2026-12-06) 작은 것만 index에 넣고, 나머지는 a/common-N.json(각 약 12MB)으로 나눠 처음 쓸 때 받아요
const INLINE_MAX = 22 * 1024, CHUNK = 12 * 1048576, inline = {}, chunks = [];
for (const [rel, it] of Object.entries(common).sort((a, b) => a[0] < b[0] ? -1 : 1)) {
  if (it.buf.length <= INLINE_MAX) { inline[rel] = `data:${it.m};base64,${it.buf.toString('base64')}`; continue; }
  let c = chunks[chunks.length - 1];
  if (!c || c.size + it.buf.length > CHUNK) chunks.push(c = { size: 0, files: {} });
  c.files[rel] = it; c.size += it.buf.length;
}
chunks.forEach((c, i) => { packs['common-' + i] = c.files; });
// 나라 묶음도 아티팩트 한 파일 한도(16MB)를 넘으면 <나라>~1, ~2 …로 나눠요 (게임 1 그림 합치기 2026-12-08: 멕시코 25MB)
const PACK_MAX = 14 * 1048576, splitKeys = [];
for (const k of selectedKeys) {
  const all = Object.entries(packs[k]);
  let cur = packs[k] = {}, size = 0, n = 0;
  for (const [rel, it] of all) {
    if (size && size + it.buf.length > PACK_MAX) { const key = k + '~' + (++n); splitKeys.push(key); cur = packs[key] = {}; size = 0; }
    cur[rel] = it; size += it.buf.length;
  }
}
const packKeys = [...selectedKeys, ...splitKeys, ...chunks.map((_, i) => 'common-' + i)];
const owner = {}, index = {};   // 경로 → 묶음 이름 · 묶음 → [경로, 시작, 길이, 종류]
for (const k of packKeys) {
  let off = 0; index[k] = [];
  for (const [p, it] of Object.entries(packs[k])) { owner[p] = k; index[k].push([p, off, it.buf.length, it.m]); off += it.buf.length; }
}

const shim = `<script>window.__A=${JSON.stringify(inline)};window.__O=${JSON.stringify(owner)};window.__I=${JSON.stringify(index)};(function(){
var P={};function pack(k){return P[k]||(P[k]=fetch('a/'+k+'.wasm').then(function(r){return r.arrayBuffer()}).then(function(ab){var l=window.__I[k];for(var i=0;i<l.length;i++){var e=l[i];window.__A[e[0]]=URL.createObjectURL(new Blob([new Uint8Array(ab,e[1],e[2])],{type:e[3]}))}}).catch(function(){}))}
function norm(v){return String(v).replace(/^\\.\\//,'')}
var d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{get:function(){return d.get.call(this)},set:function(v){var k=norm(v),im=this;
 if(window.__A[k]){d.set.call(im,window.__A[k]);return}var c=window.__O[k];if(!c){d.set.call(im,v);return}
 pack(c).then(function(){d.set.call(im,window.__A[k]||v)})},configurable:true});
var f=window.fetch;window.fetch=function(u,o){var k=typeof u==='string'?norm(u):'';var c=window.__O[k];
 if(c&&!window.__A[k])return pack(c).then(function(){return f(window.__A[k]||u,o)});return f(window.__A[k]||u,o)};
})();</script>`;

let html = renderIndex('web');
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, href) => `<style>${fs.readFileSync(path.join(SRC, href), 'utf8')}</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  if (/^https?:/.test(src)) return m;
  const file = src === 'platform.js' ? adapterPath('web') : path.join(SRC, src);
  const platform = src === 'platform.js' && FULL_ART ? `Object.assign(window.Platform, { name: 'steam', qualityMax: 'high', artScale: 2, videoBase: 'video/' });` : '';
  return `<script>${fs.readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script')}
${platform}</script>`;
});
const MAPVER = !!EXTRA && fs.existsSync(path.join(EXTRA, 'assets', 'map')) ? (process.env.PREVIEW_MAPVER || 'v4') : null;   // 맵 시안을 덮어쓰면 그 판의 바닥 띠·가운데 상징물도 켜요 (DUEL.mapVer)
const extraPaths = extraNew.map(e => path.relative(path.join(EXTRA, 'assets'), e).split(path.sep).join('/')).filter(p => !p.startsWith('video/') && included('assets/' + p));
html = html.replace('</body>', `<script>if(window.ASSET_PATHS)for(const p of ${JSON.stringify(extraPaths)})ASSET_PATHS.add(p)</script></body>`);   // 미리보기에만 덮어쓴 새 파일(3D 모델 등)도 목록에
html = html.replace('<head>', '<head>' + shim + '<script>window.__AW_PREVIEW__=true;' + (FULL_ART ? `window.__AW_ART_BASE__=${JSON.stringify(artBase)};` : '') + (only ? `window.__AW_ONLY__=${JSON.stringify(only)};` : '') + (MAPVER ? `window.__AW_MAPVER__='${MAPVER}';` : '') + '</script>');
const NOTE = path.join(ROOT, 'teams', '3-개발', '미리보기-현황.html');   // 맨 위 "들어간 것 / 아직" 표 (미리보기에만)
if (fs.existsSync(NOTE)) html = html.replace('</body>', fs.readFileSync(NOTE, 'utf8') + '</body>');

fs.writeFileSync(path.join(OUT, 'index.html'), html);
const formatSize = bytes => `${bytes}바이트 (${(bytes / 1000000).toFixed(2)}MB, ${(bytes / 1048576).toFixed(2)}MiB)`;
const artifactWarning = bytes => bytes > ARTIFACT_LIMIT ? '  ⚠ 256MiB 넘음' : '';
const indexSize = fs.statSync(path.join(OUT, 'index.html')).size;
let total = indexSize;
// 영상·자막은 낱개 파일로 배포해요 (사용자 2026-12-14 오프닝 영상 코드 먼저)
const videoSrc = path.join(SRC, 'assets', 'video');
if (FULL_ART && fs.existsSync(videoSrc)) {
  const videoOut = path.join(OUT, 'video');
  fs.mkdirSync(videoOut, { recursive: true });
  for (const entry of fs.readdirSync(videoSrc, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.(mp4|json)$/i.test(entry.name)) continue;
    const dest = path.join(videoOut, entry.name);
    fs.copyFileSync(path.join(videoSrc, entry.name), dest);
    const size = fs.statSync(dest).size;
    total += size;
    console.log(`  video/${entry.name} ${formatSize(size)}${artifactWarning(size)}`);
  }
}
for (const k of packKeys) {
  const p = path.join(OUT, 'a', k + '.wasm');   // 이름만 .wasm (아티팩트가 받는 바이너리 종류) — 내용은 그림·소리 바이트를 이어 붙인 것
  fs.writeFileSync(p, Buffer.concat(Object.values(packs[k]).map(it => it.buf)));
  const size = fs.statSync(p).size;
  total += size;
  console.log(`  a/${k}.wasm ${formatSize(size)}${artifactWarning(size)}`);
}
console.log(`✔ ${path.join(OUT, 'index.html')} ${formatSize(indexSize)} (작은 공통 그림 ${Object.keys(inline).length}개 · 공통 묶음 ${chunks.length}개)${indexSize > LIMIT_MB * 1048576 ? '  ⚠ 16MiB 넘음' : ''}${artifactWarning(indexSize)}`);
console.log(`  폴더 전체 ${formatSize(total)} (묶음 ${packKeys.length}개)${artifactWarning(total)}`);
