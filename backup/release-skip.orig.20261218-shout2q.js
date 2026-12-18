// 출시 ZIP·미리보기에서 빼는 그림 (게임 1 tools/build.js RELEASE_SKIP과 같은 규칙, EDD2-19): 게임이 부르지 않는 그림만 빼요. 원본(src/assets)은 안 지워요.
//   ① 스킬 16방향 그림 skill/seq/<나라>-<n>-<부분>-d<번호> : game.js DIR_ART에 연결된 것만 (연결하면 저절로 다시 들어가요)
//   ② 3타 마무리 큰 초승달 fx/melee-<무기>-finish2(-dN) — 게임 1에서 뺐어요 (f95abc20)
//   ③ 단계 장면으로 바뀐 탈것 그림 skill/seq/<프랑스2·콜롬비아2·네덜란드2·튀르키예2>-ride — 단, game.js RIDE_SEQ(스팀판 한 몸 시트, GDD 0-33 v92)에 있으면 스팀 빌드엔 넣어요
//   ③-2 스팀판만 쓰는 한 몸 시트 skill/seq/<RIDE_SEQ 나라>-ride : 웹 빌드에서는 빼요 (웹도 쓰는 예전 탈것 RIDE_ART·멕시코1 독수리는 그대로)
//   ④ 장수 테두리 빛 walk·dir/<나라>-rim · 장수 컷인 hero/<나라>-cutin (코드에 없음)
//   ⑤ 3D 상징물 높음용 land3d/<나라>-hi.glb : 웹 빌드에서만 빼요 (스팀 화질 빌드엔 들어가요)
//   ⑦ 스팀판 전용 그림 <폴더>/<이름>-steam.webp (게임 1 src/assets-steam과 같은 것) : 웹 빌드에서만 빼요
//   ⑥ 장수 노멀맵 dir·walk·attack/<이름>-n : 읽는 코드가 생길 때까지
const fs = require('fs'), path = require('path');
const STEAM = process.env.WEB_FULL === '1';   // 스팀 화질(원본 그림 그대로) 빌드
function releaseSkip(srcDir) {
  const src = fs.readFileSync(path.join(srcDir, 'game.js'), 'utf8');
  const m0 = src.match(/const DIR_ART = (\{[^\n]*?\});/);
  const DIR_ART = m0 ? Function('return ' + m0[1])() : null;
  const keysOf = re => { const m = src.match(re); return new Set(m ? [...m[1].matchAll(/'([\w-]+)'\s*:/g)].map(x => x[1]) : []); };
  const RIDE_SEQ = keysOf(/const RIDE_SEQ = \{([\s\S]*?)\};/), WEB_RIDE = keysOf(/const RIDE_ART = \{([\s\S]*?)\};/);
  WEB_RIDE.add(src.match(/const EAGLE_RIDE = \{ id: '([\w-]+)'/)?.[1]);   // 멕시코1 독수리 탈것은 웹도 써요
  return rel => {   // rel = assets/ 다음 경로 (예: skill/seq/korea-1-act-d3.webp)
    let m = rel.match(/^skill\/seq\/(\w+-[12])-([\w-]+?)-d\d+\.webp$/);
    if (m && DIR_ART) return !(DIR_ART[m[1]] || []).includes(m[2]);
    if (/^fx\/melee-\w+-finish2(-d\d+)?\.webp$/.test(rel)) return true;
    m = rel.match(/^skill\/seq\/(\w+-[12])-ride\.webp$/);
    if (m && RIDE_SEQ.has(m[1])) return !STEAM && !WEB_RIDE.has(m[1]);   // ③-2 스팀판 한 몸 시트
    if (/^skill\/seq\/(france-2|colombia-2|netherlands-2|turkiye-2)-ride\.webp$/.test(rel)) return true;
    if (/^(walk|dir)\/\w+-rim\.webp$/.test(rel) || /^hero\/\w+-cutin\.webp$/.test(rel)) return true;
    if (!STEAM && /^land3d\/[\w-]+-hi\.glb$/.test(rel)) return true;
    if (!STEAM && /^[\w/-]+-steam\.webp$/.test(rel)) return true;   // ⑦ 스팀판 전용 그림 <이름>-steam (게임 1 src/assets-steam과 같은 것, 디자인 0b63727 네덜란드1 포탄 궤적)   // ⑤ 3D 상징물 높음용(-hi, 합 24MB)은 스팀 화질 빌드(WEB_FULL=1)에만 — 웹은 화질 최대가 '보통'이라 안 불러요 (디자인 2026-12-15)
    if (/^(dir|walk|attack)\/[\w-]+-n\.webp$/.test(rel)) return true;   // ⑥ 장수 노멀맵(-n): 아직 읽는 코드가 없어요 (GDD 3-3 J '장수 빛'을 넣을 때 이 줄을 빼요)
    return false;
  };
}
module.exports = { releaseSkip };
