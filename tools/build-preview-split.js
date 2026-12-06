// 폰 미리보기 나눠 싣기 (의존성 없음): dist/preview-split/index.html + a/<나라>.json 30개
//   node tools/build-preview-split.js
// 왜: 한 파일 빌드(build-single.js)가 그림이 늘어 85MB → 아티팩트 한 파일 한도(16MB)를 넘어요 (팀장 2026-11-30 제안 '가').
// 방법: index.html 하나에 공통 그림만 data URI(window.__A)로 넣고, 나라별 그림·소리는 a/<나라>.json(경로→data URI)으로 나눠요.
//       <img>.src·fetch('assets/...') 가 그 나라 파일을 처음 찾을 때 a/<나라>.json 을 받아 채운 뒤 넣어요.
const fs = require('fs');
const path = require('path');
const { renderIndex, adapterPath, ROOT } = require('./platforms');
const SRC = path.join(ROOT, 'src'), OUT = path.join(ROOT, 'dist', 'preview-split');
const LIMIT_MB = 16;

const MIME = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg' };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const keys = [...fs.readFileSync(path.join(SRC, 'data.js'), 'utf8').matchAll(/C\('(\w+)', '\w+'/g)].map(m => m[1]);
if (keys.length !== 30) throw new Error('나라 30개를 못 찾았어요: ' + keys.length);
// 고르기 화면에 모든 나라가 쓰는 그림(장수 얼굴·국기)과 여러 나라가 같이 쓰는 그림은 공통
const SHARED = new Set(['skill/seq/korea-debris.webp', 'weapon/korea-ranged.webp', 'weapon/israel-ranged.webp', 'skill/prop/israel-1.webp']);
const ownerOf = rel => {
  const f = rel.replace(/^assets\//, '');
  if (/^hero\/\w+\.webp$/.test(f) || f.startsWith('flag/') || SHARED.has(f)) return null;
  for (const k of keys) if (new RegExp(`(^|[/-])${k}([-./]|$)`).test(f)) return k;
  return null;
};

const common = {}, packs = Object.fromEntries(keys.map(k => [k, {}]));
for (const f of walk(path.join(SRC, 'assets'))) {
  const m = MIME[path.extname(f).toLowerCase()]; if (!m) continue;
  const rel = path.relative(SRC, f).split(path.sep).join('/');
  const uri = `data:${m};base64,${fs.readFileSync(f).toString('base64')}`;
  const k = ownerOf(rel);
  (k ? packs[k] : common)[rel] = uri;
}
// 공통 그림이 16MB를 넘게 커져서(게임 1 최신 그림 동기화 2026-12-06) 작은 것만 index에 넣고, 나머지는 a/common-N.json(각 약 12MB)으로 나눠 처음 쓸 때 받아요
const INLINE_MAX = 30 * 1024, CHUNK = 12 * 1048576, inline = {}, chunks = [];
for (const [rel, uri] of Object.entries(common).sort((a, b) => a[0] < b[0] ? -1 : 1)) {
  if (uri.length <= INLINE_MAX) { inline[rel] = uri; continue; }
  let c = chunks[chunks.length - 1];
  if (!c || c.size + uri.length > CHUNK) chunks.push(c = { size: 0, files: {} });
  c.files[rel] = uri; c.size += uri.length;
}
chunks.forEach((c, i) => { packs['common-' + i] = c.files; });
const packKeys = [...keys, ...chunks.map((_, i) => 'common-' + i)];
const owner = {};   // 경로 → 묶음 이름 (나라 또는 common-N)
for (const k of packKeys) for (const p of Object.keys(packs[k])) owner[p] = k;

const shim = `<script>window.__A=${JSON.stringify(inline)};window.__O=${JSON.stringify(owner)};(function(){
var P={};function pack(k){return P[k]||(P[k]=fetch('a/'+k+'.json').then(function(r){return r.json()}).then(function(j){for(var p in j)window.__A[p]=j[p]}).catch(function(){}))}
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
  return `<script>${fs.readFileSync(file, 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`;
});
html = html.replace('<head>', '<head>' + shim + '<script>window.__AW_PREVIEW__=true;</script>');

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'a'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'index.html'), html);
let total = 0;
for (const k of packKeys) {
  const p = path.join(OUT, 'a', k + '.json');
  fs.writeFileSync(p, JSON.stringify(packs[k]));
  total += fs.statSync(p).size;
}
const mb = fs.statSync(path.join(OUT, 'index.html')).size / 1048576;
console.log(`✔ dist/preview-split/index.html ${mb.toFixed(2)}MB (작은 공통 그림 ${Object.keys(inline).length}개 · 공통 묶음 ${chunks.length}개)${mb > LIMIT_MB ? '  ⚠ 16MB 넘음' : ''}`);
console.log(`  a/<나라·common-N>.json ${packKeys.length}개 합 ${(total / 1048576).toFixed(1)}MB (나라별 ${Object.keys(owner).length}개)`);
