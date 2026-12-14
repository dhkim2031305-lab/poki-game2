// 웹 빌드용 그림 크기 되돌리기 (2026-12-12): 디자인이 src/assets 그림을 AI 2배로 키워요(Steam 품질).
//   웹 사이트 빌드·미리보기는 용량 한도(사이트 ZIP·첫 판 20MB·아티팩트 256MB) 때문에 원래 크기로 줄여 묶어요.
//   기준 크기 = tools/web-sizes.json (2배 교체 전 src/assets 실측, 경로 → [가로, 세로]). 그보다 큰 그림만 줄여요.
//   WEB_FULL=1 이면 줄이지 않아요(Steam 빌드용). 결과는 .cache/web-resize/<sha1>.webp 에 저장해 다음 빌드에서 다시 써요.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync, spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const SIZES = JSON.parse(fs.readFileSync(path.join(__dirname, 'web-sizes.json'), 'utf8'));
const CACHE = path.join(ROOT, '.cache', 'web-resize');
let shrunk = 0, requal = 0;
// 웹 품질 다시 저장 (사용자 2026-12-13 웹 용량 (가) "제안대로"): 웹 빌드·미리보기에서만 이 폴더 webp를 품질 Q로 다시 저장 — 해상도 그대로, 작아질 때만. 원본·Steam(WEB_FULL=1)은 그대로
const WEB_Q = [[/^skill\/seq\//, '66:70:6'], [/^map3d\//, 80], [/^(attack|fx|extra)\//, 75]];   // 스킬 그림: 품질 66 · 투명도 품질 70 (웹 250MB 한도, 2026-12-13 — 263.7MB → 아래로)
// 목록(web-sizes.json)에 없는 새 2배 그림도 폴더별 원래 높이로 (디자인 A-3 장수 그림이 나라별로 계속 들어와요, 2026-12-13): 높이가 이보다 크면 비율 그대로 줄여요
const MAX_H = { dir: 384, walk: 384, react: 384, react2: 384, attack: 512, fallen: 384, pose: 384 };   // react2 = 맞는 반응 6칸 (디자인 0937b1d, 웹은 칸 384)
const webQ = rel => { if (process.env.WEB_Q_OFF === '1') return null; const r = rel.replace(/^assets\//, ''); for (const [re, q] of WEB_Q) if (re.test(r)) return q; return null; };
function imgSize(buf) {   // webp(VP8/VP8L/VP8X)·png 머리에서 크기 읽기
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const t = buf.toString('ascii', 12, 16);
    if (t === 'VP8X') return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
    if (t === 'VP8L') { const b = buf.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; }
    if (t === 'VP8 ') return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
  }
  if (buf.readUInt32BE(0) === 0x89504e47) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
  return null;
}
function webSize(rel, buf) {
  const name = rel.replace(/^assets\//, '');
  if (SIZES[name]) return SIZES[name];
  const mh = MAX_H[name.split('/')[0]], hv = mh && imgSize(buf);
  return hv && hv[1] > mh ? [Math.round(hv[0] * mh / hv[1]), mh] : null;
}
// rel = 'assets/dir/korea.webp' 처럼 src 기준 경로
function webBuf(rel, buf) {
  if (process.env.WEB_FULL === '1') return buf;
  const q = path.extname(rel).toLowerCase() === '.webp' ? webQ(rel) : null;
  let want = webSize(rel, buf);
  if (!want) return q ? requalify(rel, buf, q) : buf;
  const have = imgSize(buf); if (!have || (have[0] <= want[0] && have[1] <= want[1])) return q ? requalify(rel, buf, q) : buf;
  if (Math.abs(have[0] / have[1] - want[0] / want[1]) > .02 * want[0] / want[1]) {   // 기준 뒤 그림 모양이 바뀜(예: 근정전 다시 그림): 비율 지켜 기준 넓이 안으로만 줄여요
    const k = Math.sqrt(want[0] * want[1] / (have[0] * have[1])); if (k >= 1) return buf;
    want = [Math.round(have[0] * k), Math.round(have[1] * k)];
  }
  const ext = path.extname(rel).toLowerCase(), key = crypto.createHash('sha1').update(buf).update(want.join('x') + (q ? 'q' + q + 'pil' : '')).digest('hex');
  const out = path.join(CACHE, key + ext);
  if (!fs.existsSync(out)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const tmp = path.join(CACHE, key + '.in' + ext); fs.writeFileSync(tmp, buf);
    execFileSync('convert', [tmp, '-filter', 'Lanczos', '-resize', want.join('x') + '!', ...(ext === '.webp' ? ['-quality', '88', '-define', 'webp:alpha-quality=100', '-define', 'webp:method=6'] : []), out]);
    fs.unlinkSync(tmp);
    if (q && ext === '.webp') { const t2 = out + '.q.webp'; try { execFileSync('python3', [path.join(__dirname, 'web-q.py'), out, t2, String(q)]); if (fs.statSync(t2).size < fs.statSync(out).size) fs.renameSync(t2, out); else fs.unlinkSync(t2); } catch {} }   // 줄인 뒤 품질도 (PIL)
  }
  shrunk++;
  return fs.readFileSync(out);
}
function requalify(rel, buf, q, cacheScope = '') {   // 크기는 그대로, 품질만 (작아질 때만 바꿔요)
  const key = crypto.createHash('sha1').update(buf).update('q' + q + 'pil').digest('hex');
  const out = path.join(CACHE, (cacheScope ? cacheScope + '-' : '') + key + '.webp');
  if (!fs.existsSync(out)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const tmp = fs.mkdtempSync(path.join(CACHE, 'q-'));
    try {
      const input = path.join(tmp, 'in.webp'), candidate = path.join(tmp, 'out.webp');
      fs.writeFileSync(input, buf);
      const result = spawnSync('python3', [path.join(__dirname, 'web-q.py'), input, candidate, String(q)]);   // PIL 종료 상태로 다시 저장 성공 여부를 확인해요
      if (result.status !== 0 || !fs.existsSync(candidate)) return buf;
      fs.renameSync(fs.statSync(candidate).size < buf.length ? candidate : input, out);   // 동시 빌드에서도 완성된 파일만 캐시에 올려요
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  const b = fs.readFileSync(out); if (b.length < buf.length) requal++;
  return b;
}
module.exports = { webBuf, webSize, requalify, shrunkCount: () => shrunk, requalCount: () => requal };
