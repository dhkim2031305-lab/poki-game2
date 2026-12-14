// 출시팀 장수 오프닝 에셋 가져오기 (사용자 2026-12-14 오프닝 영상 코드 먼저)
// node tools/video-sync.js [--dry]
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const release = path.join(root, 'teams', '5-출시', '장수-소개영상');
const destination = path.join(root, 'src', 'assets', 'video');
const dry = process.argv.includes('--dry');

function filesIn(dir) {
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => entry.name).sort();
}

function syncVideos() {
  const subtitleDir = path.join(release, '자막');
  const trialDir = path.join(release, '시험판', 'video');   // 출시팀 2026-12-14: 시험판·조립기 출력은 시험판/video/<나라>-<ko|en>.mp4
  const copies = new Map();
  const keys = new Set();
  for (const file of filesIn(subtitleDir)) {
    const match = /^\d+-([a-z0-9]+)\.json$/.exec(file);
    if (!match) continue;
    const key = match[1];
    if (keys.has(key)) throw new Error(`자막 원본 중복: ${key}`);
    keys.add(key);
    copies.set(key + '.json', path.join(subtitleDir, file));
  }
  if (keys.size !== 30) throw new Error(`자막 원본 30개 필요 (현재 ${keys.size}개)`);
  const trials = fs.existsSync(trialDir) ? filesIn(trialDir) : [];
  for (const key of keys) {
    for (const lang of ['ko', 'en']) {
      const prefix = `${key}-${lang}`;
      const target = prefix + '.mp4';
      const matches = trials.filter(file => file.startsWith(prefix) && file.endsWith('.mp4'));
      if (!matches.length) continue;
      const source = matches.includes(target) ? target : matches[0];
      if (matches.length > 1) console.warn(`${target}: 후보 ${matches.length}개 중 ${source} 사용`);
      copies.set(target, path.join(trialDir, source));
    }
  }
  if (!dry) fs.mkdirSync(destination, { recursive: true });
  for (const [name, source] of copies) {
    const target = path.join(destination, name);
    if (!dry) fs.copyFileSync(source, target);
    console.log(`${dry ? '[dry] ' : ''}${path.relative(root, source)} → ${path.relative(root, target)}`);
  }
  console.log(`자막 ${keys.size}개 · 영상 ${copies.size - keys.size}개`);
}

try { syncVideos(); }
catch (err) { console.error(err.message); process.exitCode = 1; }
