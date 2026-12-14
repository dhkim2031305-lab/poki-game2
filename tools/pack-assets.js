// 사이트 빌드용 그림·소리 묶기 (사용자 2026-12-08 "맞춰": 파일 수를 사이트 한도에 맞춰요)
//   그림이 약 2,000개로 늘어 CrazyGames 1,500개 · itch.io 1,000개 한도를 넘어서, src/assets 를 나라별·공통 묶음(assets/pack/<이름>.bin)으로 합쳐요.
//   게임 코드는 그대로예요: index.html 맨 앞의 작은 스크립트(shim)가 <img>.src·fetch('assets/...') 를 가로채
//   그 파일이 든 묶음을 처음 한 번 받아 Blob URL로 바꿔 넣어요. 나라 그림은 그 나라를 고를 때만 받아요.
const fs = require('fs');
const path = require('path');
const { webBuf } = require('./web-resize');

const MIME = { '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.json': 'application/json', '.glb': 'model/gltf-binary' };
// 장수 오프닝 에셋 제외 (사용자 2026-12-14 오프닝 영상 코드 먼저)
const walk = (d, excluded) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
  const file = path.join(d, e.name);
  if (file === excluded) return [];
  return e.isDirectory() ? walk(file, excluded) : [file];
});
const PACK_MAX = 12 * 1048576;   // 묶음 하나 12MB 안 (한 번에 받는 양)
// 고르기 화면에서 모든 나라가 쓰는 그림(장수 얼굴·국기)과 여러 나라가 같이 쓰는 그림은 공통
const SHARED = new Set(['skill/seq/korea-debris.webp', 'weapon/korea-ranged.webp', 'weapon/israel-ranged.webp', 'skill/prop/israel-1.webp']);
// 타이틀까지 받는 그림만 따로 작은 묶음 'boot' (game.js loadAssets 목록과 같음) — 예전엔 공통 묶음 12MB×3을 타이틀에서 통째로 받아 첫 다운로드가 44MB였어요 (QA 2026-12-12, CrazyGames 50MB)
const BOOT = /^assets\/(hero\/[a-z]+\.webp|flag\/|room\.webp|title-bg\.webp|fx\/(slash|thrust|smash|hit|death|wave)\.webp|3d\/(floor|wall|wall-top)\.webp|skill\/icon-(dash|area|barrage|zone)\.webp|extra\/ui-dots\.webp|item\/)/;

function packAssets(SRC) {
  const keys = [...fs.readFileSync(path.join(SRC, 'data.js'), 'utf8').matchAll(/C\('(\w+)', '\w+'/g)].map(m => m[1]);
  if (keys.length !== 30) throw new Error('나라 30개를 못 찾았어요: ' + keys.length);
  const ownerOf = rel => {
    const f = rel.replace(/^assets\//, '');
    if (/^hero\/\w+\.webp$/.test(f) || f.startsWith('flag/') || SHARED.has(f)) return null;
    for (const k of keys) if (new RegExp(`(^|[/-])${k}([-./]|$)`).test(f)) return k;
    return null;
  };
  const groups = { boot: [], common: [] };
  for (const k of keys) groups[k] = [];
  const skip = require('./release-skip').releaseSkip(SRC); let skipped = 0;
  for (const f of walk(path.join(SRC, 'assets'), path.join(SRC, 'assets', 'video')).sort()) {
    const m = MIME[path.extname(f).toLowerCase()]; if (!m || path.basename(f).startsWith('.')) continue;
    const rel = path.relative(SRC, f).split(path.sep).join('/');
    if (skip(rel.replace(/^assets\//, ''))) { skipped++; continue; }   // 게임이 안 부르는 그림 (tools/release-skip.js, EDD2-19)
    groups[BOOT.test(rel) ? 'boot' : ownerOf(rel) || 'common'].push({ rel, m, buf: webBuf(rel, fs.readFileSync(f)) });   // 2배 그림은 원래 크기로 (tools/web-resize.js)
  }
  const packs = [];   // { name, files: [{rel, m, buf}] }
  for (const [g, files] of Object.entries(groups)) {
    let cur = null, size = 0, n = 0;
    for (const it of files) {
      if (!cur || size + it.buf.length > PACK_MAX) { cur = { name: n ? `${g}~${n}` : g, files: [] }; packs.push(cur); size = 0; n++; }
      cur.files.push(it); size += it.buf.length;
    }
  }
  const owner = {}, index = {}, out = [];
  for (const p of packs) {
    let off = 0; index[p.name] = [];
    for (const it of p.files) { owner[it.rel] = p.name; index[p.name].push([it.rel, off, it.buf.length, it.m]); off += it.buf.length; }
    out.push({ name: `assets/pack/${p.name}.bin`, data: Buffer.concat(p.files.map(it => it.buf)) });
  }
  const shim = `<script>window.__O=${JSON.stringify(owner)};window.__I=${JSON.stringify(index)};(function(){
var A={},P={};function pack(k){return P[k]||(P[k]=fetch('assets/pack/'+k+'.bin').then(function(r){return r.arrayBuffer()}).then(function(ab){var l=window.__I[k];for(var i=0;i<l.length;i++){var e=l[i];A[e[0]]=URL.createObjectURL(new Blob([new Uint8Array(ab,e[1],e[2])],{type:e[3]}))}}).catch(function(){}))}
function norm(v){return String(v).replace(/^\\.\\//,'')}
var d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
Object.defineProperty(HTMLImageElement.prototype,'src',{get:function(){return d.get.call(this)},set:function(v){var k=norm(v),im=this;
 if(A[k]){d.set.call(im,A[k]);return}var c=window.__O[k];if(!c){d.set.call(im,v);return}
 pack(c).then(function(){d.set.call(im,A[k]||v)})},configurable:true});
var f=window.fetch;window.fetch=function(u,o){var k=typeof u==='string'?norm(u):'';var c=window.__O[k];
 if(c&&!A[k])return pack(c).then(function(){return f(A[k]||u,o)});return f(A[k]||u,o)};
})();</script>`;
  return { files: out, shim, count: Object.keys(owner).length };
}

module.exports = { packAssets };
