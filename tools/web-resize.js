// 웹 빌드용 그림 크기 되돌리기 (2026-12-12): 디자인이 src/assets 그림을 AI 2배로 키워요(Steam 품질).
//   웹 사이트 빌드·미리보기는 용량 한도(사이트 ZIP·첫 판 20MB·아티팩트 256MB) 때문에 원래 크기로 줄여 묶어요.
//   기준 크기 = tools/web-sizes.json (2배 교체 전 src/assets 실측, 경로 → [가로, 세로]). 그보다 큰 그림만 줄여요.
//   WEB_FULL=1 이면 줄이지 않아요(Steam 빌드용). 결과는 .cache/web-resize/<sha1>.webp 에 저장해 다음 빌드에서 다시 써요.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');
const SIZES = JSON.parse(fs.readFileSync(path.join(__dirname, 'web-sizes.json'), 'utf8'));
const CACHE = path.join(ROOT, '.cache', 'web-resize');
let shrunk = 0;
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
// rel = 'assets/dir/korea.webp' 처럼 src 기준 경로
function webBuf(rel, buf) {
  if (process.env.WEB_FULL === '1') return buf;
  let want = SIZES[rel.replace(/^assets\//, '')]; if (!want) return buf;
  const have = imgSize(buf); if (!have || (have[0] <= want[0] && have[1] <= want[1])) return buf;
  if (Math.abs(have[0] / have[1] - want[0] / want[1]) > .02 * want[0] / want[1]) {   // 기준 뒤 그림 모양이 바뀜(예: 근정전 다시 그림): 비율 지켜 기준 넓이 안으로만 줄여요
    const k = Math.sqrt(want[0] * want[1] / (have[0] * have[1])); if (k >= 1) return buf;
    want = [Math.round(have[0] * k), Math.round(have[1] * k)];
  }
  const ext = path.extname(rel).toLowerCase(), key = crypto.createHash('sha1').update(buf).update(want.join('x')).digest('hex');
  const out = path.join(CACHE, key + ext);
  if (!fs.existsSync(out)) {
    fs.mkdirSync(CACHE, { recursive: true });
    const tmp = path.join(CACHE, key + '.in' + ext); fs.writeFileSync(tmp, buf);
    execFileSync('convert', [tmp, '-filter', 'Lanczos', '-resize', want.join('x') + '!', ...(ext === '.webp' ? ['-quality', '88', '-define', 'webp:alpha-quality=100', '-define', 'webp:method=6'] : []), out]);
    fs.unlinkSync(tmp);
  }
  shrunk++;
  return fs.readFileSync(out);
}
module.exports = { webBuf, shrunkCount: () => shrunk };
